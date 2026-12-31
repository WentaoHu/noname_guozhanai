import timers from "node:timers/promises";

const retryDelays = [1000, 2000, 4000];

function allHumansDeadAndLeft(seats, humans) {
	return humans.length > 0 && humans.length === seats.size &&
		new Set(humans.map(p => p.seatId)).size === seats.size &&
		humans.every(p => seats.has(p.seatId) && p.dead === true && p.left === true);
}

async function play({ host, generation, target, signal, emit, snapshots }) {
	const room = { generation, roomId: host.roomId };
	let joined;
	let seats;
	let early;
	let immediate;
	try {
		while (!signal.aborted) {
			const next = snapshots.next();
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
					emit({ ...room, type: "waiting", joined, target });
				}
				if (joined !== target || signal.aborted || !(await host.start())) continue;
				signal.throwIfAborted();
				seats = present;
				emit({ ...room, type: "started", humans: target, ai: 8 - target });
				continue;
			}

			if (phase === "over") return "normal";
			if (phase !== "playing" || early || !allHumansDeadAndLeft(seats, humans)) continue;

			// 排空同一轮已入队的通知，让已确认的 over 优先。没有后续快照也立即收局。
			early = new Promise(resolve => {
				immediate = setImmediate(resolve, "allHumansDeadAndLeft");
			});
		}
	} finally {
		clearImmediate(immediate);
	}
}

async function releaseHost(host, snapshots) {
	// dispose 先结束快照流，唤醒仍在等待 next() 的迭代器。
	try {
		await host?.dispose();
	} finally {
		await snapshots?.return?.();
	}
}

async function runRound({ runtime, options, createHost, signal, emit }, generation) {
	const { browser, origin, lobby } = runtime;
	let context, host, snapshots, onAbort;
	try {
		context = await browser.newContext();
		signal.throwIfAborted();
		host = await createHost({ context, origin, lobby, options, generation, signal });
		signal.throwIfAborted();
		snapshots = host.snapshots[Symbol.asyncIterator]();
		const stopped = new Promise(resolve => {
			onAbort = () => resolve();
			signal.addEventListener("abort", onAbort, { once: true });
		});
		const reason = await Promise.race([
			play({ host, generation, target: options.humans ?? 2, signal, emit, snapshots }),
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
		try {
			await releaseHost(host, snapshots);
		} finally {
			await context?.close();
		}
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
