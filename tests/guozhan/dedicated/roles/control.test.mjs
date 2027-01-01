import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setImmediate } from "node:timers/promises";
import { test } from "node:test";
import vm from "node:vm";
import { createRoomConfig } from "../../../../packages/dedicated-server/config/room.mjs";
import { installHost } from "../../../../packages/dedicated-server/host/page.mjs";
import { runSessions } from "../../../../packages/dedicated-server/session/index.mjs";
import { projection } from "../config/samples.mjs";

const copy = value => structuredClone(value);
const ok = value => ({ ok: true, value });
const failure = (code, path) => ({ ok: false, error: { code, path } });
const config = (revision = 0, choice_num = "7") => ({
	profileId: "default", revision, settings: { choice_num }, effective: { choice_num }, restrictions: {}, temporaryPaths: [],
});
const seat = (seatId, dead = false, left = false) => ({ seatId, dead, left });

class Host {
	constructor({ generation, roomConfig, controlled }) {
		assert.equal(controlled, true);
		this.generation = generation;
		this.roomId = "reused-room-id";
		this.appliedRevision = roomConfig.revision;
		this.phase = "waiting";
		this.humans = [];
		this.attempts = 0;
		this.starts = 0;
		this.finishes = [];
		this.disposals = 0;
		this.snapshots = new ReadableStream({ start: stream => { this.stream = stream; } });
	}

	push() {
		this.stream.enqueue(copy({
			roomId: this.roomId, generation: this.generation, phase: this.phase, humans: this.humans, control: this.gate,
		}));
	}

	waiting(...ids) {
		assert.equal(this.phase, "waiting");
		this.humans = ids.map(id => seat(id));
		this.push();
	}

	round(phase, humans = this.humans) {
		this.phase = phase;
		this.humans = humans;
		this.push();
	}

	async controlMembers() {
		return { phase: this.phase, seatIds: this.humans.filter(human => !human.left).map(human => human.seatId) };
	}

	async setStartControl(gate) {
		this.gate = gate;
		this.push();
	}

	async start(permit) {
		this.attempts++;
		const seats = this.humans.map(p => p.seatId);
		await this.beforeStart?.();
		if (this.humans.length !== 2 || seats.some((id, i) => this.humans[i].seatId !== id)) return false;
		assert.deepEqual(permit, this.gate);
		this.starts++;
		this.round("playing");
		return true;
	}

	async applyConfig(value) {
		const result = await this.apply?.(value) ?? ok({ status: "applied", appliedRevision: value.revision });
		if (result.value?.status === "applied") this.appliedRevision = result.value.appliedRevision;
		return result;
	}

	async finish(reason) { this.finishes.push(reason); }
	async dispose() {
		this.disposals++;
		if (!this.crashed) this.stream.close();
	}

	crash() {
		this.crashed = true;
		this.stream.error(Error("owner 已关闭"));
	}
}

async function session(t, { startPolicy = "auto", applyAtCreate, instanceId = "server-instance" } = {}) {
	const stop = new AbortController();
	const hosts = [], contexts = [], handles = [], events = [];
	let current = config();
	const profile = {
		writes: 0,
		async read() { return copy(current); },
		async commit(revision, changes) {
			assert.equal(revision, current.revision);
			const failed = await this.beforeCommit?.();
			if (failed) return failed;
			this.writes++;
			current = config(revision + 1, changes.choice_num);
			return ok(copy(current));
		},
	};
	const runtime = { browser: { async newContext() {
		const context = { closes: 0, async close() { this.closes++; } };
		contexts.push(context);
		return context;
	} } };
	let id = 0;
	const done = runSessions({
		runtime, profile, options: { humans: 2, startPolicy }, signal: stop.signal, instanceId,
		emit: event => events.push(event),
		async createHost(args) {
			const host = new Host(args);
			hosts.push(host);
			applyAtCreate?.(host);
			return host;
		},
		onControl(adapter, scope) {
			const request = (spec, baseRevision = hosts.at(-1).gate.revision) => ({
				...scope, baseRevision, requestId: "request-" + ++id, ...spec,
			});
			handles.push({
				request, adapter, scope, read: id => adapter.read(id),
				send: (id, spec) => adapter.request(id, request(spec)),
			});
		},
	});
	void done.catch(() => {});
	t.after(async () => {
		stop.abort();
		await done.catch(() => {});
		assert.ok(hosts.every(host => host.disposals === 1));
		assert.ok(contexts.every(context => context.closes === 1));
	});
	await setImmediate();
	return { events, hosts, handles, profile, done, host: hosts[0], control: handles[0] };
}

test("T29/T30/T11 可信入座、只读、旧连接、跨房、移交、离开和重新入座", async t => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const { host, hosts, control, profile, events } = await session(t, { startPolicy: "confirm-first" });
	const adminChanges = () => events.filter(event => event.type === "adminChanged")
		.map(({ reason, previousAdminSeatId, adminSeatId }) => [reason, previousAdminSeatId, adminSeatId]);
	t.mock.timers.tick(16 * 60_000);
	assert.deepEqual(adminChanges(), []);
	host.waiting("A");
	await setImmediate();
	assert.deepEqual(adminChanges(), [["assigned", null, "A"]]);
	t.mock.timers.tick(16 * 60_000);
	assert.equal(hosts.length, 1);
	assert.equal(host.starts, 0);
	host.waiting("A", "B");
	assert.equal((await control.read("A")).value.canEdit, true);
	assert.equal((await control.read("B")).value.canEdit, false);
	assert.equal((await control.read("observer")).error.code, "FORBIDDEN");
	for (const action of ["beginEdit", "commit", "confirm", "startGame", "restartRoom", "changeNumConfig"]) {
		const result = await control.send("B", { action, seatId: "A", admin: true });
		assert.equal(result.error.code, "FORBIDDEN");
	}
	for (const scope of [{ roomKey: "other" }, { roomId: "other" }, { generation: 0 }, { instanceId: "before-restart" }]) {
		assert.equal((await control.send("A", { action: "beginEdit", ...scope })).error.code, "STALE_ROOM");
	}

	const { editId } = (await control.send("A", { action: "beginEdit" })).value.snapshot;
	assert.equal((await control.read("B")).value.editId, undefined);
	assert.equal((await control.send("A", { action: "transfer", targetSeatId: "observer" })).error.code, "FORBIDDEN");
	const transfer = control.request({ action: "transfer", targetSeatId: "B" });
	const transferred = await control.adapter.request("A", transfer);
	assert.equal(transferred.value.snapshot.canManage, false);
	assert.deepEqual(await control.adapter.request("A", transfer), transferred);
	assert.equal((await control.send("A", { action: "commit", editId, changes: { choice_num: "8" } })).error.code, "FORBIDDEN");
	assert.equal((await control.send("B", { action: "commit", editId, changes: { choice_num: "8" } })).error.code, "STALE_EDIT");

	await control.send("B", { action: "beginEdit" });
	host.waiting("A");
	assert.equal((await control.read("A")).value.editing, false);
	assert.equal((await control.read("B")).error.code, "FORBIDDEN");
	host.waiting();
	await setImmediate();
	host.waiting("B-rejoined");
	assert.equal((await control.read("B-rejoined")).value.adminSeatId, "B-rejoined");
	assert.equal((await control.read("B-rejoined")).value.confirmed, false);
	assert.equal((await control.send("B", { action: "confirm" })).error.code, "FORBIDDEN");
	assert.equal(hosts.length, 1);
	assert.equal(host.disposals, 0);
	assert.equal(profile.writes, 0);
	assert.deepEqual(adminChanges(), [
		["assigned", null, "A"],
		["transfer", "A", "B"],
		["departure", "B", "A"],
		["departure", "A", null],
		["assigned", null, "B-rejoined"],
	]);
});

test("T31/T32 满员与编辑同轮，写盘与回读分别解锁，重复提交只写一次", async t => {
	const { host, control, profile, events } = await session(t);
	const write = Promise.withResolvers(), apply = Promise.withResolvers();
	profile.beforeCommit = () => write.promise;
	host.apply = () => apply.promise;
	host.waiting("A");
	const begin = control.send("A", { action: "beginEdit" });
	host.waiting("A", "B");
	const { editId } = (await begin).value.snapshot;
	const request = control.request({ action: "commit", editId, changes: { choice_num: "8" } });
	const saving = control.adapter.request("A", request);
	const duplicate = control.adapter.request("A", request);
	await setImmediate();
	assert.equal(host.gate.saving, true);
	assert.equal(host.gate.revision, 0);
	assert.equal(host.attempts, 0);
	write.resolve();
	await setImmediate();
	assert.equal(host.gate.revision, 1);
	assert.equal(host.gate.appliedRevision, 0);
	assert.equal(host.attempts, 0);
	apply.resolve(ok({ status: "applied", appliedRevision: 1 }));
	const result = await saving;
	assert.deepEqual(await duplicate, result);
	assert.equal(result.value.snapshot.effective.choice_num, "8");
	assert.equal(result.value.snapshot.confirmed, true);
	await setImmediate();
	assert.equal(host.starts, 1);
	assert.equal(profile.writes, 1);
	assert.deepEqual(events.filter(e => e.type === "waiting").map(e => e.joined), [0, 1, 2]);
	assert.deepEqual(events.filter(e => e.type === "settings").map(e => e.status), ["saved", "applied"]);
	assert.equal((await control.adapter.request("A", { ...request, changes: { choice_num: "9" } })).error.code, "DUPLICATE");
	const stale = await control.adapter.request("A", control.request({ action: "confirm" }, 0));
	assert.equal(stale.error.code, "REVISION_CONFLICT");
	assert.equal(stale.snapshot.revision, 1);
});

test("T31 取消编辑保留原先确认状态，auto 满员取消后直接开局", async t => {
	const { host, control, profile } = await session(t);
	host.waiting("A");
	const { editId } = (await control.send("A", { action: "beginEdit" })).value.snapshot;
	host.waiting("A", "B");
	await setImmediate();
	assert.equal(host.attempts, 0);
	assert.equal((await control.send("A", { action: "cancel", editId: "old" })).error.code, "STALE_EDIT");
	assert.equal((await control.send("A", { action: "cancel", editId })).value.snapshot.confirmed, true);
	await setImmediate();
	assert.equal(host.starts, 1);
	assert.equal(profile.writes, 0);
});

test("T03/T07–T10/T31 首局满员后确认，正常优先，指定下局暂停，提前结束后自动继承", async t => {
	const { events, host, hosts, control, handles } = await session(t, { startPolicy: "confirm-first" });
	host.waiting("A", "B");
	await setImmediate();
	assert.equal(host.attempts, 0);
	const confirm = control.request({ action: "confirm" });
	const results = await Promise.all([control.adapter.request("A", confirm), control.adapter.request("A", confirm)]);
	assert.deepEqual(results[0], results[1]);
	await setImmediate();
	assert.equal(host.starts, 1);
	assert.equal((await control.send("A", { action: "holdNext", targetGeneration: 3 })).error.code, "STALE_ROOM");
	assert.equal((await control.send("A", { action: "holdNext", targetGeneration: 2 })).value.status, "held");
	host.round("playing", [seat("A", false, true), seat("B", false, true)]);
	await setImmediate();
	assert.deepEqual(host.finishes, []);
	host.round("playing", [seat("A", true, true), seat("B", true, true)]);
	host.round("over");
	host.round("over");
	await setImmediate();
	assert.deepEqual(host.finishes, ["normal"]);
	assert.equal(hosts.length, 2);
	const second = hosts[1];
	assert.equal((await control.send("A", { action: "holdNext", targetGeneration: 2 })).error.code, "STALE_ROOM");
	assert.equal((await handles[1].adapter.request("A", confirm)).error.code, "STALE_ROOM");
	second.waiting("A");
	assert.equal((await handles[1].read("A")).value.confirmed, false);
	assert.equal((await handles[1].send("A", { action: "confirm" })).ok, true);
	assert.equal(second.attempts, 0);
	second.waiting("A", "B");
	await setImmediate();
	assert.equal(second.starts, 1);
	assert.equal((await handles[1].read("A")).value.holdGeneration, undefined);
	second.round("playing", [seat("A", true, true), seat("B", true, false)]);
	await setImmediate();
	assert.deepEqual(second.finishes, []);
	second.round("playing", [seat("A", true, true), seat("B", true, true)]);
	await setImmediate();
	await setImmediate();
	assert.equal(hosts.length, 3);
	assert.deepEqual(second.finishes, ["allHumansDeadAndLeft"]);
	hosts[2].waiting("A");
	await setImmediate();
	assert.equal(hosts[2].attempts, 0);
	hosts[2].waiting("A", "B");
	await setImmediate();
	assert.equal(hosts[2].starts, 1);
	assert.deepEqual(events.filter(e => e.type === "started").map(e => e.generation), [1, 2, 3]);
});

test("T32 临界退座释放竞争，开局先获准时拒绝当局编辑", async t => {
	const { host, control } = await session(t);
	const first = Promise.withResolvers();
	host.beforeStart = () => first.promise;
	host.waiting("A", "B");
	await setImmediate();
	assert.equal(host.attempts, 1);
	host.waiting("A");
	first.resolve();
	await setImmediate();
	assert.equal(host.starts, 0);
	const edit = await control.send("A", { action: "beginEdit" });
	assert.equal(edit.ok, true);
	assert.equal((await control.send("A", { action: "cancel", editId: edit.value.snapshot.editId })).ok, true);
	const second = Promise.withResolvers();
	host.beforeStart = () => second.promise;
	host.waiting("A", "B2");
	await setImmediate();
	const editLate = control.send("A", { action: "beginEdit" });
	second.resolve();
	assert.equal((await editLate).error.code, "INVALID_PHASE");
	assert.equal(host.starts, 1);
});

for (const leaves of [false, true]) {
	test("T27/T30 保存中排队移交" + (leaves ? "、真人退房及重入" : "，作废旧编辑权"), async t => {
		const { host, control, profile } = await session(t, { startPolicy: "confirm-first" });
		host.waiting("A", "B");
		const { editId } = (await control.send("A", { action: "beginEdit" })).value.snapshot;
		const gate = Promise.withResolvers();
		profile.beforeCommit = () => gate.promise;
		const saved = control.send("A", { action: "commit", editId, changes: { choice_num: "8" } });
		await setImmediate();
		const transfer = control.send("A", { action: "transfer", targetSeatId: "B", baseRevision: 1 });
		if (leaves) host.waiting("B");
		assert.equal(profile.writes, 0);
		assert.equal(host.attempts, 0);
		gate.resolve();
		assert.equal((await saved).ok, !leaves);
		assert.equal((await transfer).ok, !leaves);
		assert.equal((await control.read("B")).value.adminSeatId, "B");
		assert.equal((await control.read("B")).value.revision, 1);
		assert.equal(profile.writes, 1);
		if (leaves) {
			host.waiting("B", "A-new");
			assert.equal((await control.read("A-new")).value.canManage, false);
		}
		await setImmediate();
		assert.equal(host.starts, 1);
	});
}

test("T27 写入、预检和应用失败保持开局阻塞，恢复后只开一次", async t => {
	const { host, control, profile, events } = await session(t, { startPolicy: "confirm-first" });
	host.waiting("A", "B");
	const { editId } = (await control.send("A", { action: "beginEdit" })).value.snapshot;
	const edit = { action: "commit", editId, changes: { choice_num: "8" } };
	for (const [code, path] of [["NO_PAIRS", "guozhanPool"], ["WRITE_FAILED", "/private/default.json"]]) {
		profile.beforeCommit = () => failure(code, path);
		const result = await control.send("A", edit);
		assert.equal(result.error.code, code);
		assert.equal(result.error.path, code === "WRITE_FAILED" ? "profile" : path);
		assert.equal(result.snapshot.editId, editId);
		assert.equal(result.snapshot.revision, 0);
		assert.equal(host.attempts, 0);
	}
	profile.beforeCommit = undefined;
	host.apply = () => failure("APPLY_FAILED", "choice_num");
	const failed = await control.send("A", edit);
	assert.equal(failed.error.code, "APPLY_FAILED");
	assert.deepEqual([failed.snapshot.revision, failed.snapshot.appliedRevision], [1, 0]);
	assert.equal(profile.writes, 1);
	await control.send("A", { action: "cancel", editId });
	assert.equal((await control.send("A", { action: "confirm" })).error.code, "APPLY_FAILED");
	assert.equal(host.attempts, 0);
	const corrected = await control.send("A", { action: "beginEdit" });
	host.apply = undefined;
	assert.equal((await control.send("A", { ...edit, editId: corrected.value.snapshot.editId, changes: { choice_num: "7" } })).ok, true);
	await setImmediate();
	assert.equal(host.starts, 1);
	assert.equal(profile.writes, 2);
	assert.deepEqual(events.filter(e => e.type === "settings").map(e => e.status),
		["saveFailed", "saveFailed", "saved", "applyFailed", "saved", "applied"]);
});

test("T27 等待房重建只读取已提交版本，实际应用后重入开局，无虚假终局", async t => {
	const { host, control, hosts, handles, profile, events } = await session(t, { startPolicy: "confirm-first" });
	host.waiting("A", "B");
	const { editId } = (await control.send("A", { action: "beginEdit" })).value.snapshot;
	host.apply = () => ok({ status: "rejoinRequired", revision: 1, appliedRevision: 0 });
	const result = await control.send("A", { action: "commit", editId, changes: { choice_num: "8" } });
	assert.equal(result.value.status, "rejoinRequired");
	assert.deepEqual([result.value.snapshot.revision, result.value.snapshot.appliedRevision], [1, 0]);
	await setImmediate();
	assert.equal(host.starts, 0);
	assert.equal(host.disposals, 1);
	assert.equal(hosts.length, 2);
	assert.equal(events.some(e => e.type === "ended"), false);
	assert.equal((await control.read("A")).error.code, "STALE_ROOM");
	hosts[1].waiting("A2");
	const incoming = (await handles[1].read("A2")).value;
	assert.equal(incoming.effective.choice_num, "8");
	assert.equal(incoming.appliedRevision, 1);
	assert.equal(incoming.confirmed, true);
	hosts[1].waiting("A2", "B2");
	await setImmediate();
	assert.equal(hosts[1].starts, 1);
	assert.equal(profile.writes, 1);
});

test("T27 重建等待房未回读新版本时终止，不重试或误报开局", async t => {
	const { host, control, hosts, profile, events, done } = await session(t, {
		applyAtCreate(host) { if (host.generation === 2) host.appliedRevision = 0; },
	});
	host.waiting("A");
	const { editId } = (await control.send("A", { action: "beginEdit" })).value.snapshot;
	host.apply = () => ok({ status: "rejoinRequired", revision: 1, appliedRevision: 0 });
	assert.equal((await control.send("A", { action: "commit", editId, changes: { choice_num: "8" } })).ok, true);
	await assert.rejects(done, { code: "APPLY_FAILED" });
	assert.equal(hosts.length, 2);
	assert.equal(profile.writes, 1);
	assert.equal(events.some(e => ["started", "ended"].includes(e.type)), false);
});

test("T27/T32 保存途中 owner 崩溃，旧回执失效，重建等落盘完成且重新确认", async t => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const { events, host, control, hosts, handles, profile } = await session(t);
	host.waiting("A");
	const { editId } = (await control.send("A", { action: "beginEdit" })).value.snapshot;
	const persist = Promise.withResolvers();
	profile.beforeCommit = () => persist.promise;
	const saved = control.send("A", { action: "commit", editId, changes: { choice_num: "8" } });
	await setImmediate();
	host.crash();
	await setImmediate();
	t.mock.timers.tick(10_000);
	const beforeCommit = [host.disposals, hosts.length];
	persist.resolve();
	assert.deepEqual(beforeCommit, [1, 1]);
	assert.equal((await saved).error.code, "STALE_ROOM");
	await setImmediate();
	t.mock.timers.tick(1000);
	await setImmediate();
	assert.equal(profile.writes, 1);
	assert.equal(hosts.length, 2);
	assert.equal((await control.send("A", { action: "confirm" })).error.code, "STALE_ROOM");
	hosts[1].waiting("A2", "B2");
	const view = (await handles[1].read("A2")).value;
	assert.equal(view.appliedRevision, 1);
	assert.equal(view.confirmed, false);
	assert.equal(events.some(e => ["started", "ended"].includes(e.type)), false);
	await handles[1].send("A2", { action: "confirm" });
	await setImmediate();
	assert.equal(hosts[1].starts, 1);
});

test("T32 旧 owner 的应用成功回执迟到时不能确认新一代", async t => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const { host, control, hosts, handles, profile } = await session(t);
	host.waiting("A");
	const { editId } = (await control.send("A", { action: "beginEdit" })).value.snapshot;
	const readback = Promise.withResolvers();
	host.apply = () => readback.promise;
	const pending = control.send("A", { action: "commit", editId, changes: { choice_num: "8" } });
	await setImmediate();
	host.crash();
	await setImmediate();
	readback.resolve(ok({ status: "applied", appliedRevision: 1 }));
	assert.equal((await pending).error.code, "STALE_ROOM");
	await setImmediate();
	t.mock.timers.tick(1000);
	await setImmediate();
	assert.equal(profile.writes, 1);
	assert.equal(hosts.length, 2);
	hosts[1].waiting("A-new", "B");
	await setImmediate();
	assert.equal(hosts[1].attempts, 0);
	assert.deepEqual([(await handles[1].read("A-new")).value.appliedRevision, hosts[1].gate.confirmed], [1, false]);
});

test("T27 F3 逐叶保存、复核运行与持久偏好、保留未编辑 CLI 层", async t => {
	const dir = await mkdtemp(join(tmpdir(), "ds-03a-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const path = join(dir, "profile.json");
	const original = { profileId: "default", schemaVersion: 1, revision: 8, settings: {} };
	await writeFile(path, JSON.stringify(original));
	let rejectOverlay = false;
	const service = createRoomConfig({
		projection, configPath: path, patch: { guozhanPool: { packs: { guozhan_shi: true, guozhan_bingqing_shi: true } } },
		async preflight(settings) {
			if (rejectOverlay && settings.guozhanPool.packs.guozhan_bingqing_shi) return failure("NO_PAIRS", "guozhanPool");
			return ok({ effective: settings, restrictions: {} });
		},
	});
	const bases = await service.read();
	assert.equal(bases.revision, 8);
	const edits = { "guozhanPool.packs.guozhan_shi": false, banned: [] };
	rejectOverlay = true;
	assert.equal((await service.commit(8, edits)).error.code, "NO_PAIRS");
	assert.deepEqual(JSON.parse(await readFile(path)), original);
	rejectOverlay = false;
	assert.equal((await service.commit(8, { "guozhanPool.packs": {} })).error.code, "UNKNOWN_KEY");
	const { value } = await service.commit(8, edits);
	assert.equal(value.revision, 9);
	assert.equal(value.settings.guozhanPool.packs.guozhan_shi, false);
	assert.equal(value.settings.guozhanPool.packs.guozhan_bingqing_shi, true);
	assert.deepEqual(value.temporaryPaths, ["guozhanPool.packs.guozhan_bingqing_shi"]);
	const stored = JSON.parse(await readFile(path));
	assert.equal(stored.settings.guozhanPool.packs.guozhan_bingqing_shi, false);
	assert.deepEqual(stored.settings.banned, []);
	assert.deepEqual(JSON.parse(await readFile(path + ".bak")), original);
	assert.equal((await service.commit(8, edits)).error.code, "REVISION_CONFLICT");
	assert.deepEqual(await service.read(), value);
});

test("T29/T32 独立执行 owner 页面代码，核对旧权限、锁、版本、作用域与退座", async () => {
	const eq = (left, right) => assert.deepEqual(copy(left), right);
	const client = (id, options = {}) => ({
		id, ws: { wsid: id }, inited: true, onlineKey: id, closed: false, ...options,
	});
	const a = client("A"), b = client("B"), observer = client("observer");
	const ai = { playerid: "1" };
	const player = ws => ({ ws, playerid: ws.id, classList: { contains: () => false } });
	const status = { paused: true, waitingForPlayer: true };
	let clicked = 0;
	const socket = { url: "ws://127.0.0.1:8083", readyState: 1, addEventListener() {} };
	const game = {
		ws: socket, me: ai, onlineKey: "owner-key", onlinezhu: "1", onlineroom: true, roomId: "room",
		connectPlayers: [ai, player(a), player(b), player(observer)], dead: [],
		updateWaiting() {}, broadcast() {}, send() {},
	};
	const server = Object.fromEntries(["startGame", "restartRoom", "changeRoomConfig", "changeNumConfig"].map(name =>
		[name, () => assert.fail("调用了旧房主权限 " + name)]));
	const lib = {
		configOL: { mode: "guozhan", number: 8, choice_num: "7", mount_combine: false },
		node: { clients: [a, b, observer], observing: [observer] }, message: { server },
		element: { Client: class { close() {} } },
		hooks: { checkDie: [] }, announce: { subscribe() {} }, onover: [],
	};
	const ui = {
		connectStartButton: { click() { clicked++; game.randomMapOL(); } },
		click: { auto() { status.auto = true; } },
	};
	game.randomMapOL = () => {
		game.players = [ai, player(a), player(b), ...Array.from({ length: 5 }, (_, i) => ({ playerid: "AI" + i }))];
		lib.playerOL = Object.fromEntries(game.players.map(p => [p.playerid, p]));
	};
	const install = vm.runInNewContext("(" + installHost.toString().replace('await import("/noname.js")', "engine") + ")", {
		engine: { game, ui, lib, _status: status, get: { is: { mountCombined: () => false } } },
		URL, WebSocket: { OPEN: 1 }, ReadableStream, setTimeout, clearTimeout, structuredClone,
	});
	const page = await install({ roomId: "room", generation: 4, humans: 2, lobby: "127.0.0.1:8083",
		config: { choice_num: "7", mount_combine: false }, controlled: true });
	const shell = { generation: 4, roomId: "room", revision: 0, appliedRevision: 0, confirmed: true };
	async function publish(gate) {
		page.setStartControl({ ...shell, ...gate });
		return (await page.read()).value;
	}
	eq(page.controlMembers(), { phase: "waiting", seatIds: ["seat-1", "seat-2"] });
	for (const handler of Object.values(server).slice(0, 4)) handler.call(a);
	assert.equal(game.onlinezhu, "1");
	assert.equal(clicked, 0);
	const before = await publish({ epoch: 1 });
	// Same seats, but the owner has already received a newer lock.
	page.setStartControl({ ...shell, epoch: 2, editing: true });
	assert.equal(page.start(before.control), false);
	const locked = (await page.read()).value;
	assert.equal(page.start({ ...locked.control, editing: false }), false);
	const saving = await publish({ epoch: 3, saving: true });
	assert.equal(page.start(saving.control), false);
	eq(page.applyConfig({ choice_num: "8", mount_combine: false }), {});
	const saved = await publish({ epoch: 4, revision: 1 });
	assert.equal(page.start(saved.control), false);
	const applied = await publish({ epoch: 5, revision: 1, appliedRevision: 1 });
	assert.equal(page.start({ ...applied.control, generation: 3 }), false);
	assert.equal(page.start({ ...applied.control, roomId: "other" }), false);
	assert.equal(page.start({ ...applied.control, appliedRevision: 0 }), false);
	lib.configOL.choice_num = "9";
	eq(page.start(applied.control), { mismatch: "choice_num" });
	lib.configOL.choice_num = "8";
	b.closed = true;
	// The Session hasn't consumed a leave yet. The owner still sees it.
	assert.equal(page.start(applied.control), false);
	assert.equal((await page.read()).value.humans.length, 1);
	assert.equal(clicked, 0);
	b.closed = false;
	game.updateWaiting();
	const returned = (await page.read()).value;
	assert.equal(await page.start(returned.control), true);
	assert.equal(page.start(returned.control), false);
	assert.equal(clicked, 1);
	assert.equal(game.onlinezhu, "1");
	assert.equal(status.auto, true);
});
