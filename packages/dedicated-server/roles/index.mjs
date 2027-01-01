import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { isRecord } from "../config/settings.mjs";

const scopeKeys = ["instanceId", "roomKey", "roomId", "generation"];
const commands = new Set(["beginEdit", "commit", "cancel", "confirm", "transfer", "holdNext"]);
const isId = id => typeof id === "string" && id.length > 0 && id.length <= 128;

// Error details cross a player boundary. In particular, the store uses local
// file paths and includes filesystem diagnostics in its errors.
function safeError({ code, path, allowed, revision }) {
	if (["WRITE_FAILED", "NOT_FOUND", "TYPE", "VERSION"].includes(code) && /[/\\]/.test(path)) {
		return { code, path: "profile", revision };
	}
	return { code, path, allowed, revision };
}

export function mayStart(control) {
	return control.confirmed && !control.editing && !control.saving &&
		control.revision === control.appliedRevision && !control.rejoinRequired;
}

// The adapter may pass only a seat alias looked up on the owner from the
// actual Client binding. A command's payload is never a source of identity.
export function createRoomControl({ host, profile, initial, scope, lifecycle, signal, emit }) {
	let committed = initial;
	let appliedRevision = host.appliedRevision;
	let edit, admin, error;
	let members = { phase: "waiting", seatIds: [] };
	let saving = false;
	let rejoinRequired = false;
	let active = true;
	let epoch = 0;
	let tail = Promise.resolve();
	const background = Promise.withResolvers();
	const receipts = new Map();
	const live = () => active && !signal.aborted;
	const currentGate = () => ({
		generation: scope.generation, roomId: scope.roomId, epoch, revision: committed.revision, appliedRevision,
		confirmed: !lifecycle.needsConfirmation, editing: !!edit, saving, rejoinRequired, temporaryPaths: committed.temporaryPaths,
	});

	function queue(operation) {
		const result = tail.then(operation);
		tail = result.catch(() => {});
		return result;
	}

	function view(seatId) {
		const canManage = seatId === admin;
		return globalThis.structuredClone({
			...scope, phase: members.phase, adminSeatId: admin ?? null, seatIds: members.seatIds, seatId,
			canManage, canEdit: canManage && members.phase === "waiting" && !rejoinRequired,
			editId: canManage ? edit : undefined, holdGeneration: lifecycle.holdGeneration,
			...currentGate(), settings: committed.settings, effective: committed.effective,
			restrictions: committed.restrictions, error,
		});
	}

	async function publish() {
		epoch++;
		if (live()) await host.setStartControl(currentGate());
	}

	function setAdmin(seatId, reason) {
		if (admin === seatId) return;
		const previousAdminSeatId = admin ?? null;
		admin = seatId;
		emit({ type: "adminChanged", generation: scope.generation, roomId: scope.roomId,
			reason, previousAdminSeatId, adminSeatId: admin ?? null });
	}

	async function refresh() {
		members = await host.controlMembers();
		for (const seatId of receipts.keys()) {
			if (!members.seatIds.includes(seatId)) receipts.delete(seatId);
		}
		if (!members.seatIds.includes(admin)) {
			setAdmin(members.seatIds[0], admin ? "departure" : "assigned");
			if (edit) {
				edit = undefined;
				await publish();
			}
		}
	}
	const reject = (code, path, seatId) => ({
		ok: false, error: { code, path }, ...(seatId !== undefined && { snapshot: view(seatId) }),
	});

	function report(status) {
		emit({ type: "settings", generation: scope.generation, roomId: scope.roomId, status,
			revision: committed.revision, appliedRevision, ...(error && { code: error.code }) });
	}

	function confirm() {
		lifecycle.needsConfirmation = false;
		if (lifecycle.holdGeneration <= scope.generation) delete lifecycle.holdGeneration;
	}

	async function commit(changes) {
		saving = true;
		await publish();
		try {
			// An empty draft can confirm the current applied version without a write.
			if (isRecord(changes) && !Reflect.ownKeys(changes).length && committed.revision === appliedRevision) {
				confirm();
				edit = error = undefined;
				return { status: "applied" };
			}
			const result = await profile.commit(committed.revision, changes);
			if (result.ok) lifecycle.needsConfirmation = true;
			if (!live()) return { error: { code: "STALE_ROOM", path: "generation" } };
			if (!result.ok) {
				error = safeError(result.error);
				if (error.code === "REVISION_CONFLICT") {
					lifecycle.needsConfirmation = true;
					edit = undefined;
					try {
						committed = await profile.read();
					} catch (cause) {
						appliedRevision = undefined;
						error = safeError(cause);
					}
				}
				report("saveFailed");
				return { error };
			}
			committed = result.value;
			error = undefined;
			await publish();
			report("saved");
			const application = await host.applyConfig(committed);
			if (!live()) return { error: { code: "STALE_ROOM", path: "generation" } };
			if (application.ok && application.value.status === "rejoinRequired") {
				rejoinRequired = true;
				lifecycle.confirmOnApply = committed.revision;
				edit = undefined;
				report("rejoinRequired");
				return { status: "rejoinRequired" };
			}
			if (!application.ok || application.value.status !== "applied" || application.value.appliedRevision !== committed.revision) {
				error = application.ok ? { code: "APPLY_FAILED", path: "appliedRevision" } : safeError(application.error);
				report("applyFailed");
				return { error };
			}
			appliedRevision = committed.revision;
			confirm();
			edit = undefined;
			report("applied");
			return { status: "applied" };
		} finally {
			saving = false;
			await publish();
		}
	}

	async function execute(seatId, command) {
		const { action } = command;
		if (seatId !== admin) return reject("FORBIDDEN", "action", seatId);
		if (command.baseRevision !== committed.revision) return reject("REVISION_CONFLICT", "baseRevision", seatId);
		if (action === "holdNext") {
			if (!["playing", "over"].includes(members.phase)) return reject("INVALID_PHASE", "action", seatId);
			if (command.targetGeneration !== scope.generation + 1) return reject("STALE_ROOM", "targetGeneration", seatId);
			lifecycle.holdGeneration = command.targetGeneration;
			return { ok: true, value: { status: "held", snapshot: view(seatId) } };
		}
		if (rejoinRequired) return reject("STALE_ROOM", "generation", seatId);
		if (action === "transfer") {
			if (command.targetSeatId === admin || !members.seatIds.includes(command.targetSeatId)) {
				return reject("FORBIDDEN", "targetSeatId", seatId);
			}
			setAdmin(command.targetSeatId, "transfer");
			edit = undefined;
			await publish();
			return { ok: true, value: { snapshot: view(seatId) } };
		}
		if (members.phase !== "waiting") return reject("INVALID_PHASE", "action", seatId);
		if (action === "beginEdit" || action === "confirm") {
			if (edit) return reject("EDIT_LOCKED", "editId", seatId);
		} else if (!edit || command.editId !== edit) {
			return reject("STALE_EDIT", "editId", seatId);
		}
		let status;
		if (action === "commit") {
			const result = await commit(command.changes);
			if (!live()) return reject("STALE_ROOM", "generation");
			await refresh();
			if (!members.seatIds.includes(seatId)) return reject("FORBIDDEN", "connection");
			if (result.error) return { ok: false, error: result.error, snapshot: view(seatId) };
			status = result.status;
		} else {
			if (action === "confirm") {
				if (committed.revision !== appliedRevision) return reject("APPLY_FAILED", "appliedRevision", seatId);
				confirm();
				error = undefined;
			} else {
				edit = action === "beginEdit" ? randomUUID() : undefined;
				if (committed.revision === appliedRevision) error = undefined;
			}
			await publish();
		}
		return { ok: true, value: { status, snapshot: view(seatId) } };
	}

	return {
		adapter: Object.freeze({
			async read(seatId) {
				return queue(async () => {
					if (!live()) return reject("STALE_ROOM", "generation");
					await refresh();
					return members.seatIds.includes(seatId)
						? { ok: true, value: view(seatId) } : reject("FORBIDDEN", "connection");
				});
			},
			request(seatId, command) {
				const request = globalThis.structuredClone(command);
				return queue(async () => {
					if (!live()) return reject("STALE_ROOM", "generation");
					if (!isRecord(request)) return reject("TYPE", "request");
					const stale = scopeKeys.find(key => request[key] !== scope[key]);
					if (stale) return reject("STALE_ROOM", stale);
					await refresh();
					if (!members.seatIds.includes(seatId)) return reject("FORBIDDEN", "connection");
					if (!isId(request.requestId)) return reject("VALUE", "requestId", seatId);
					if (!commands.has(request.action)) return reject("FORBIDDEN", "action", seatId);
					let previous = receipts.get(seatId);
					if (!previous) receipts.set(seatId, previous = new Map());
					const seen = previous.get(request.requestId);
					if (seen) {
						return isDeepStrictEqual(seen.request, request)
							? globalThis.structuredClone(seen.result) : reject("DUPLICATE", "requestId", seatId);
					}
					const result = await execute(seatId, request);
					previous.set(request.requestId, { request, result });
					return globalThis.structuredClone(result);
				});
			},
		}),
		publish,
		failure: background.promise,
		observe(snapshot, target, present) {
			// Keep reading while an edit or save blocks starting. In particular,
			// the owner can fail while a durable write is still pending.
			if (!live() || saving || snapshot.control?.epoch !== epoch) return false;
			if (!mayStart(snapshot.control) || present.size !== target) {
				if ((admin || present.size) && !present.has(admin)) {
					void queue(async () => { if (live()) await refresh(); }).catch(background.reject);
				}
				return false;
			}
			return queue(async () => {
				if (!live()) return false;
				await refresh();
				if (snapshot.control?.epoch !== epoch || members.phase !== "waiting" || !mayStart(snapshot.control) ||
					!mayStart(currentGate()) || present.size !== target || members.seatIds.length !== target ||
					!members.seatIds.every(seatId => present.has(seatId))) return false;
				try {
					return await host.start(snapshot.control);
				} catch (cause) {
					if (cause.code !== "APPLY_FAILED") throw cause;
					appliedRevision = undefined;
					lifecycle.needsConfirmation = true;
					error = safeError(cause);
					report("applyFailed");
					await publish();
					return false;
				}
			});
		},
		close() {
			active = false;
		},
		drain() {
			return tail;
		},
	};
}
