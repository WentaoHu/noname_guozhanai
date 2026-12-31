import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";

const run = promisify(execFile);

async function counters(browser, lobbyPid) {
	// CDP is carried over Playwright's private pipe. Never enumerate by image name.
	const session = await browser.newBrowserCDPSession();
	let processInfo;
	try {
		({ processInfo } = await session.send("SystemInfo.getProcessInfo"));
	} finally {
		await session.detach();
	}
	const pids = [process.pid, lobbyPid, ...processInfo.map(item => item.id)];
	const options = { windowsHide: true, timeout: 10000 };
	if (process.platform === "win32") {
		const command = "Get-Process -Id " + pids.join(",") +
			" -ErrorAction SilentlyContinue | ForEach-Object { [Console]::WriteLine(('{0} {1} {2}' -f $_.Id, $_.WorkingSet64, $_.TotalProcessorTime.Ticks)) }";
		const { stdout } = await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", command], options);
		return stdout.trim().split(/\r?\n/).map(line => {
			const [pid, rss, ticks] = line.split(" ").map(Number);
			return { pid, rss, cpuMs: ticks / 10000 };
		});
	}

	const { stdout } = await run("ps", ["-p", pids.join(","), "-o", "pid=,rss=,time="], { ...options, env: { ...process.env, LC_ALL: "C" } });
	return stdout.trim().split("\n").map(line => {
		const [pid, kb, time] = line.trim().split(/\s+/);
		const [seconds, minutes, hours = 0, days = 0] = time.split(/[:-]/).reverse().map(Number);
		const cpuMs = 1000 * (seconds + 60 * minutes + 3600 * hours + 86400 * days);
		return { pid: Number(pid), rss: Number(kb) * 1024, cpuMs };
	});
}

export async function sampleResources(browser, lobbyPid, intervalMs = 5000) {
	const before = await counters(browser, lobbyPid);
	const started = performance.now();
	await delay(intervalMs);
	const after = await counters(browser, lobbyPid);
	const elapsedMs = performance.now() - started;
	const initial = new Map(before.map(item => [item.pid, item.cpuMs]));
	let cpuMs = 0;
	let rssBytes = 0;
	for (const item of after) {
		rssBytes += item.rss;
		if (initial.has(item.pid)) cpuMs += item.cpuMs - initial.get(item.pid);
	}
	return {
		elapsedMs, cpuPercent: 100 * cpuMs / elapsedMs, rssBytes,
		contexts: browser.contexts().length, pids: after.map(item => item.pid),
	};
}
