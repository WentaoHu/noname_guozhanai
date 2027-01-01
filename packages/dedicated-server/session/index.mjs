import { applicationError } from "../config/room.mjs";
import { clearImmediate, setImmediate } from "node:timers";
import timers from "node:timers/promises";

const retryDelays = [1000, 2000, 4000];

function allHumansDeadAndLeft(seats, humans) {
	return humans.length > 0 && humans.length === seats.size &&
		new Set(humans.map(p => p.seatId)).size === seats.size &&
		humans.every(p => seats.has(p.seatId) && p.dead === true && p.left === true);
}

async function play({ host, generation, target, signal, emit, snapshots, roomConfig }) {
	const room = { generation, roomId: host.roomId };
	const version = roomConfig && {
		revision: roomConfig.revision, appliedRevision: host.appliedRevision, temporaryPaths: roomConfig.temporaryPaths,
	};
	let joined;
	let seats;
	let eligible = false;
	let early;
	let immediate;
	try {
		while (!signal.aborted) {
			// 先发起读取，让同轮异步返回的 over 有机会先于提前结束送达。
			const next = snapshots.next();
			if (eligible && !early) {
				early = new Promise(resolve => {
					immediate = setImmediate(resolve, "allHumansDeadAndLeft");
				});
			}
			const item = await (early ? Promise.race([next, early]) : next);
			signal.throwIfAborted();
			if (item === "allHumansDeadAndLeft") return item;
			if (item.done) throw Error("主机快照流意外关闭");
			const { value } = item;
			if (value.generation !== generation || value.roomId !== room.roomId) continue;

			const { phase, humans } = value;
			if (!seats) {
				if (phase !== "waiting") continue;
				const present = new Set(humans.filter(p => !p.left && p.seatId != null).map(p => p.seatId));
				if (joined !== present.size) {
					joined = present.size;
					emit({ ...room, ...version, type: "waiting", joined, target });
				}
				if (joined !== target || signal.aborted || !(await host.start())) continue;
				signal.throwIfAborted();
				seats = present;
				emit({ ...room, type: "started", humans: target, ai: 8 - target });
				continue;
			}

			if (phase === "over") return "normal";
			if (phase !== "playing") continue;
			eligible = allHumansDeadAndLeft(seats, humans);
			if (!eligible && early) {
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

async function runRound({ runtime, options, createHost, signal, emit, profile }, generation) {
	const { browser, origin, lobby, diagnostics, build } = runtime;
	let context, host, snapshots, onAbort;
	try {
		const roomConfig = profile ? await profile.read() : undefined;
		signal.throwIfAborted();
		context = await browser.newContext();
		signal.throwIfAborted();
		host = await createHost({ context, origin, lobby, options, generation, signal, ...(roomConfig && { roomConfig }), ...(diagnostics && { diagnostics, build }) });
		signal.throwIfAborted();
		if (roomConfig && host.appliedRevision !== roomConfig.revision) throw applicationError(roomConfig, "appliedRevision");
		snapshots = host.snapshots[Symbol.asyncIterator]();
		const stopped = new Promise(resolve => {
			onAbort = () => resolve();
			signal.addEventListener("abort", onAbort, { once: true });
		});
		const reason = await Promise.race([
			play({ host, generation, target: options.humans ?? 2, signal, emit, snapshots, roomConfig }),
			stopped,
		]);
		if (signal.aborted) return;
		await Promise.race([host.finish(reason), stopped]);
		if (!signal.aborted) emit({ type: "ended", generation, roomId: host.roomId, reason });
	} catch (cause) {
		if (!signal.aborted) return { cause };
	} finally {
		if (onAbort) signal.removeEventListener("abort", onAbort);
		// 清理失败禁止再建房。
		await releaseRound(host, context, snapshots);
	}
}

export async function runSessions(config) {
	const { signal } = config;
	let failures = 0;
	for (let generation = 1; !signal.aborted; generation++) {
		const failure = await runRound(config, generation);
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
