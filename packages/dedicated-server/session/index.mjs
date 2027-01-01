import { applicationError } from "../config/room.mjs";
import { createRoomControl } from "../roles/index.mjs";
import { randomUUID } from "node:crypto";
import { clearImmediate, setImmediate } from "node:timers";
import timers from "node:timers/promises";

const retryDelays = [1000, 2000, 4000];

function earlyEndReason(seats, humans) {
	if (!humans.length || humans.length !== seats.size ||
		new Set(humans.map(p => p.seatId)).size !== seats.size ||
		!humans.every(p => seats.has(p.seatId) && p.left === true && (p.dead === true || p.exited === true))) return;
	return humans.every(p => p.dead === true) ? "allHumansDeadAndLeft" : "allHumansLeft";
}

async function play({ host, generation, target, signal, emit, snapshots, roomConfig, control }) {
	const room = { generation, roomId: host.roomId };
	const version = roomConfig && {
		revision: roomConfig.revision, appliedRevision: host.appliedRevision, temporaryPaths: roomConfig.temporaryPaths,
	};
	let joined;
	let seats;
	let reason;
	let early;
	let immediate;
	try {
		while (!signal.aborted) {
			// 先发起读取，让同轮异步返回的 over 有机会先于提前结束送达。
			const next = snapshots.next();
			if (reason && !early) {
				early = new Promise(resolve => {
					immediate = setImmediate(resolve, "early");
				});
			}
			const item = await (early ? Promise.race([next, early]) : next);
			signal.throwIfAborted();
			if (item === "early") return reason;
			if (item.done) throw Error("主机快照流意外关闭");
			const { value } = item;
			if (value.generation !== generation || value.roomId !== room.roomId) continue;

			const { phase, humans } = value;
			if (!seats) {
				if (phase !== "waiting") continue;
				if (value.control?.rejoinRequired) return "rejoinRequired";
				const present = new Set(humans.filter(p => !p.left && p.seatId != null).map(p => p.seatId));
				if (joined !== present.size) {
					joined = present.size;
					const current = value.control && {
						revision: value.control.revision, appliedRevision: value.control.appliedRevision,
						temporaryPaths: value.control.temporaryPaths,
					};
					emit({ ...room, ...version, ...current, type: "waiting", joined, target });
				}
				if (signal.aborted) continue;
				const started = control ? await control.observe(value, target, present) : joined === target && await host.start();
				if (!started) continue;
				signal.throwIfAborted();
				seats = present;
				emit({ ...room, type: "started", humans: target, ai: 8 - target });
				continue;
			}

			if (phase === "over") return "normal";
			if (phase !== "playing") continue;
			reason = earlyEndReason(seats, humans);
			if (!reason && early) {
				clearImmediate(immediate);
				early = undefined;
			}
		}
	} finally {
		clearImmediate(immediate);
	}
}

async function releaseRound(host, context, snapshots) {
	// 即使页面释放失败，也要先关闭上下文，避免 return() 等待尚未完成的 next()。
	try {
		await host?.dispose();
	} finally {
		try {
			await context?.close();
		} finally {
			await snapshots?.return?.();
		}
	}
}

async function runRound({ runtime, options, createHost, signal, emit, profile, onControl, instanceId, roomKey }, generation, lifecycle) {
	const { browser, origin, lobby, diagnostics, build } = runtime;
	let context, host, snapshots, onAbort, control;
	const hold = generation === lifecycle.holdGeneration;
	if (hold) lifecycle.needsConfirmation = true;
	try {
		const roomConfig = profile ? await profile.read() : undefined;
		const controlled = !!(roomConfig && profile.commit);
		signal.throwIfAborted();
		context = await browser.newContext();
		signal.throwIfAborted();
		host = await createHost({ context, origin, lobby, options, generation, signal, ...(roomConfig && { roomConfig }),
			...(controlled && { controlled }), ...(diagnostics && { diagnostics, build }) });
		signal.throwIfAborted();
		if (roomConfig && host.appliedRevision !== roomConfig.revision) throw applicationError(roomConfig, "appliedRevision");
		if (controlled) {
			if (lifecycle.confirmOnApply !== undefined) {
				if (!hold && lifecycle.confirmOnApply === host.appliedRevision) lifecycle.needsConfirmation = false;
				delete lifecycle.confirmOnApply;
			}
			const scope = Object.freeze({ instanceId, roomKey, roomId: host.roomId, generation });
			control = createRoomControl({ host, profile, initial: roomConfig, scope, lifecycle, signal, emit });
			await control.publish();
			await onControl?.(control.adapter, scope, host);
		}
		snapshots = host.snapshots[Symbol.asyncIterator]();
		const stopped = new Promise(resolve => {
			onAbort = () => resolve();
			signal.addEventListener("abort", onAbort, { once: true });
		});
		const reason = await Promise.race([
			play({ host, generation, target: options.humans ?? 2, signal, emit, snapshots, roomConfig, control }),
			stopped,
			...(control ? [control.failure] : []),
		]);
		if (signal.aborted) return;
		if (reason === "rejoinRequired") {
			await control.drain();
			await host.flushSettings?.();
			return;
		}
		await Promise.race([host.finish(reason), stopped]);
		if (!signal.aborted) emit({ type: "ended", generation, roomId: host.roomId, reason });
	} catch (cause) {
		if (!signal.aborted) return { cause };
	} finally {
		if (onAbort) signal.removeEventListener("abort", onAbort);
		control?.close();
		// 清理失败禁止再建房。
		try {
			await releaseRound(host, context, snapshots);
		} finally {
			await control?.drain();
		}
	}
}

export async function runSessions(config) {
	const { signal, options, onControl, profile } = config;
	const policy = options.startPolicy ?? "auto";
	if (policy !== "auto" && policy !== "confirm-first") throw Error("无效的开局策略");
	if (policy === "confirm-first" && (!onControl || !profile?.commit)) throw Error("首局确认需要房间管理入口");
	const session = { instanceId: randomUUID(), roomKey: "default", ...config };
	const lifecycle = { needsConfirmation: policy === "confirm-first" };
	let failures = 0;
	for (let generation = 1; !signal.aborted; generation++) {
		const failure = await runRound(session, generation, lifecycle);
		if (signal.aborted) return;
		if (!failure) {
			failures = 0;
			continue;
		}
		if (failure.cause?.code && failure.cause.path) throw failure.cause;
		const wait = retryDelays[failures++];
		const message = "第 " + generation + " 局主机异常中断";
		if (!wait) throw Error(message + "，连续重试失败", failure);
		// DS_EVENT error 由启动器报告最终失败。重试日志不输出页面异常内容。
		console.error(message + "，" + wait + "ms 后创建新局");
		try {
			await timers.setTimeout(wait, undefined, { signal });
		} catch (error) {
			if (!signal.aborted) throw error;
		}
	}
}
