import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";

const run = promisify(execFile);
const execOptions = { windowsHide: true, timeout: 10000 };

async function linuxUnits() {
	const { stdout } = await run("getconf", ["-a"], { ...execOptions, env: { ...process.env, LC_ALL: "C" } });
	const ticks = Number(/^CLK_TCK\s+(\d+)$/m.exec(stdout)?.[1]);
	const pageSize = Number(/^PAGESIZE\s+(\d+)$/m.exec(stdout)?.[1]);
	if (!(ticks > 0 && pageSize > 0)) throw Error("无法读取 Linux CPU 时钟频率或内存页大小");
	return { tickMs: 1000 / ticks, pageSize };
}

async function linuxCounters(pids, { tickMs, pageSize }) {
	const rows = await Promise.all(pids.map(async pid => {
		const stat = await readFile("/proc/" + pid + "/stat", "utf8").catch(error => {
			if (error.code === "ENOENT" || error.code === "ESRCH") return null;
			throw error;
		});
		if (!stat) return null;
		// comm can contain spaces and parentheses. The fields after it start at field 3.
		const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
		const cpuMs = (Number(fields[11]) + Number(fields[12])) * tickMs;
		return { pid, cpuMs, rss: Number(fields[21]) * pageSize, started: fields[19] };
	}));
	return rows.filter(Boolean);
}

async function counters(browser, lobbyPid, units) {
	// CDP is carried over Playwright's private pipe. Never enumerate by image name.
	const session = await browser.newBrowserCDPSession();
	let processInfo;
	try {
		({ processInfo } = await session.send("SystemInfo.getProcessInfo"));
	} finally {
		await session.detach();
	}
	const pids = [process.pid, lobbyPid, ...processInfo.map(item => item.id)];
	if (units) return linuxCounters(pids, units);
	if (process.platform === "win32") {
		// A renderer can exit between CDP enumeration and Get-Process. Assign
		// first so an absent PID cannot set the status of the output pipeline.
		const command = "$live = Get-Process -Id " + pids.join(",") +
			" -ErrorAction SilentlyContinue; $live | ForEach-Object { [Console]::WriteLine(('{0} {1} {2}' -f $_.Id, $_.WorkingSet64, $_.TotalProcessorTime.Ticks)) }";
		const { stdout } = await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", command], execOptions);
		if (!stdout.trim()) throw Error("未取得进程采样");
		return stdout.trim().split(/\r?\n/).map(line => {
			const [pid, rss, ticks] = line.split(" ").map(Number);
			return { pid, rss, cpuMs: ticks / 10000 };
		});
	}

	const { stdout } = await run("ps", ["-p", pids.join(","), "-o", "pid=,rss=,time="], { ...execOptions, env: { ...process.env, LC_ALL: "C" } });
	return stdout.trim().split("\n").map(line => {
		const [pid, kb, time] = line.trim().split(/\s+/);
		const [seconds, minutes, hours = 0, days = 0] = time.split(/[:-]/).reverse().map(Number);
		const cpuMs = 1000 * (seconds + 60 * minutes + 3600 * hours + 86400 * days);
		return { pid: Number(pid), rss: Number(kb) * 1024, cpuMs };
	});
}

export async function sampleResources(browser, lobbyPid, intervalMs = 5000) {
	const units = process.platform === "linux" ? await linuxUnits() : undefined;
	const before = await counters(browser, lobbyPid, units);
	const started = performance.now();
	await delay(intervalMs);
	const after = await counters(browser, lobbyPid, units);
	const elapsedMs = performance.now() - started;
	const initial = new Map(before.map(item => [item.pid, item]));
	let cpuMs = 0;
	let rssBytes = 0;
	for (const item of after) {
		rssBytes += item.rss;
		const earlier = initial.get(item.pid);
		if (earlier && earlier.started === item.started) cpuMs += item.cpuMs - earlier.cpuMs;
	}
	return {
		elapsedMs, cpuPercent: 100 * cpuMs / elapsedMs, rssBytes,
		contexts: browser.contexts().length, pids: after.map(item => item.pid),
	};
}
