import { randomInt, randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { closeSync, openSync, existsSync } from "node:fs";
import { mkdir, rename, statfs, unlink, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { experimentBuild, gameExperiment } from "./ai-report.mjs";
import { plan, save } from "./tuning-plan.mjs";
import { rebuild, rawPath } from "./nightly-report.mjs";

const root = join("test-results", "guozhan");
const archive = join(root, "nightly");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const win = process.platform === "win32";
const now = () => new Date().toISOString();
const string = { type: "string" },
	flag = { type: "boolean" };

export async function schedule(args, start = Date.now()) {
	const { values: v } = parseArgs({
		args,
		options: {
			games: string,
			groups: string,
			minutes: string,
			grace: string,
			stage: string,
			axes: string,
			rounds: string,
			seed: string,
			deck: string,
			packs: string,
			parallel: string,
			"no-adaptation": flag,
			only: string,
			run: flag,
			preview: flag,
		},
	});
	const stage = v.stage ?? "play",
		seed = Number(v.seed ?? randomInt(2 ** 32)),
		games = Number(v.games ?? 100);
	const options = {
		stage,
		seed,
		groups: Number(v.groups ?? 50),
		rounds: Number(v.rounds ?? 1),
		parallel: Number(v.parallel ?? 3),
		axes: (v.axes ?? (stage === "play" ? "slashScale" : "synergy")).split(","),
		deck: v.deck ?? "hanjin",
		packs: v.packs ?? "public-jin",
		"no-adaptation": !!v["no-adaptation"],
	};
	const budget = Number(v.minutes ?? 360) * 60000,
		grace = Number(v.grace ?? 60) * 1000;
	if (
		![games, options.parallel, budget, grace].every(x => Number.isSafeInteger(x) && x > 0) ||
		grace >= budget ||
		budget > 2147483647 ||
		games > 1000000 ||
		options.groups > 1000000 ||
		(v.only && !["auto", "tune"].includes(v.only)) ||
		(v.preview && v.run)
	)
		throw Error("Invalid nightly options");
	const { split, protocol } = await plan(options);
	const autoSeed = gameExperiment({ seed }, options.groups + 1).seed;
	const seeds = {
		...(v.only === "auto" ? {} : split),
		...(v.only === "tune"
			? {}
			: { auto: Array.from({ length: games }, (_, i) => gameExperiment({ seed: autoSeed }, i + 1).seed) }),
	};
	const common = [
		"--parallel",
		String(options.parallel),
		"--packs",
		options.packs,
		"--deck",
		options.deck,
		...(options["no-adaptation"] ? ["--no-adaptation"] : []),
	];
	const commands = {
		build: ["pnpm", "build:web"],
		auto: [
			process.execPath,
			"tests/guozhan/auto.mjs",
			String(games),
			"--observe",
			"--fast",
			"--verbose",
			"--seed",
			String(autoSeed),
			...common,
		],
		tune: [
			process.execPath,
			"tests/guozhan/tune.mjs",
			"--groups",
			String(options.groups),
			"--seed",
			String(seed),
			"--rounds",
			String(options.rounds),
			"--stage",
			stage,
			"--axes",
			options.axes.join(","),
			...common,
		],
	};
	const id = randomUUID(),
		sha = git("rev-parse", "HEAD");
	const day = new Date(start - new Date(start).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
	const dir = join(archive, day, sha, id);
	const stages = Object.entries(commands)
		.filter(([name]) => !v.only || name === "build" || name === v.only)
		.map(([name, command]) => ({ name, command, status: "pending", log: name + ".log" }));
	return {
		schema: "AI-12B/1",
		id,
		dir,
		sha,
		timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
		start: new Date(start).toISOString(),
		deadline: start + budget,
		grace,
		options,
		protocol,
		games,
		seeds,
		stages,
		run: !!v.run,
		rawRoot: root,
	};
}

export async function lock(file, owner) {
	try {
		await save(file, owner);
	} catch (e) {
		if (e.code === "EEXIST") throw Error("Nightly locked: " + file);
		throw e;
	}
	return () => unlink(file);
}

export async function register(dir, seeds, id) {
	const ledger = join(dir, "tuning-seeds"),
		claims = join(dir, "nightly", "claims");
	await mkdir(ledger, { recursive: true });
	await mkdir(claims, { recursive: true });
	for (const [partition, list] of Object.entries(seeds))
		for (const seed of list) {
			const name = seed + ".json";
			if (existsSync(join(ledger, name))) throw Error("Previously used seed " + seed);
			await save(join(claims, name), { partition, id });
			// tune owns its original exclusive ledger. Auto must never consume a future holdout.
			if (partition === "auto") await save(join(ledger, name), { partition, experiment: id });
		}
}

export function child(command, log, deadline, grace, signal) {
	const fd = openSync(log, "wx");
	const [exe, ...args] = win && command[0] === "pnpm" ? ["cmd.exe", "/d", "/c", "pnpm build:web"] : command;
	const env = { ...process.env, GUOZHAN_DISPATCH_UNTIL: String(deadline - grace) };
	const proc = spawn(exe, args, { env, detached: !win, windowsHide: true, stdio: ["ignore", fd, fd] });
	closeSync(fd);
	return new Promise(resolve => {
		let reason;
		function stop() {
			if (!proc.pid || reason) return;
			reason = signal.aborted ? "interrupted" : "timeout";
			try {
				if (win) execFileSync("taskkill.exe", ["/pid", String(proc.pid), "/t", "/f"]);
				else {
					// Chromium may start a separate process group. Close its owning
					// process too, without signalling unrelated browser sessions.
					const tree = execFileSync("ps", ["-eo", "pid=,ppid="], { encoding: "utf8" })
						.trim()
						.split("\n")
						.map(line => line.trim().split(/\s+/).map(Number));
					const descendants = new Set([proc.pid]);
					for (const parent of descendants) for (const [pid, ppid] of tree) if (ppid === parent) descendants.add(pid);
					for (const pid of [...descendants].reverse()) {
						try {
							process.kill(pid, "SIGKILL");
						} catch (e) {
							if (e.code !== "ESRCH") console.error(e.message);
						}
					}
				}
			} catch (e) {
				if (e.code !== "ESRCH") {
					console.error(e.message);
					proc.kill("SIGKILL");
				}
			}
		}
		const timer = setTimeout(stop, Math.max(1, deadline - Date.now()));
		signal.addEventListener("abort", stop);
		proc.on("error", e => {
			reason = e.message;
		});
		proc.once("close", (code, sig) => {
			clearTimeout(timer);
			signal.removeEventListener("abort", stop);
			resolve({ code, reason: reason ?? sig ?? (code ? "exit " + code : null) });
		});
	});
}

async function check(m) {
	if (git("rev-parse", "HEAD") !== m.sha || git("status", "--porcelain")) throw Error("Changed or dirty checkout");
	const disk = await statfs(m.dir);
	if (disk.bavail * disk.bsize < 2 ** 30) throw Error("Less than 1 GiB free");
	if (m.build && (await experimentBuild()).fingerprint !== m.build.fingerprint) throw Error("Build changed");
}

export async function execute(m, signal, dispatch = child, preflight = check, clock = Date.now) {
	const snapshot = async () => {
		const file = join(m.dir, "manifest.json");
		await writeFile(file + ".tmp", JSON.stringify(m, null, 2));
		await rename(file + ".tmp", file);
	};
	await snapshot();
	let blocked;
	for (const s of m.stages) {
		try {
			if (!blocked && !signal.aborted && clock() < m.deadline - m.grace) await preflight(m);
			if (signal.aborted || clock() >= m.deadline - m.grace) blocked ??= signal.aborted ? "interrupted" : "budget";
			if (blocked) {
				Object.assign(s, { status: "skipped", reason: blocked });
				continue;
			}
			s.start = now();
			s.status = "running";
			await snapshot();
			const log = join(m.dir, s.log);
			Object.assign(s, await dispatch(s.command, log, m.deadline, m.grace, signal));
			if (s.name !== "build") {
				const raw = rawPath(log);
				if (raw) s.raw = relative(m.dir, raw);
				else s.reason ??= "missing output";
			}
			s.status = s.reason === "timeout" || clock() >= m.deadline ? "timeout" : s.reason ? "failed" : "complete";
			if (s.name === "build") {
				if (s.status !== "complete") blocked = "build failed";
				else {
					m.build = await experimentBuild();
					if (m.build.buildCommit !== m.sha) throw Error("Wrong build SHA");
				}
			}
			await preflight(m);
		} catch (e) {
			blocked = e.message;
			Object.assign(s, { status: "failed", reason: blocked });
		} finally {
			s.end = now();
			await snapshot();
		}
	}
	m.end = now();
	m.status = m.stages.every(s => s.status === "complete") ? "complete" : "partial";
	await snapshot();
}

async function main(args) {
	if (args[0] === "--report" && args.length > 1) return rebuild(args.slice(1));
	const m = await schedule(args);
	if (!m.run) return console.log(JSON.stringify(m, null, 2));
	await mkdir(archive, { recursive: true });
	const unlock = await lock(join(archive, "run.lock"), { pid: process.pid, start: m.start, dir: m.dir });
	const controller = new AbortController();
	for (const sig of ["SIGINT", "SIGTERM"]) process.once(sig, () => controller.abort());
	try {
		console.log(m.dir);
		await mkdir(m.dir, { recursive: true });
		let ready = false;
		await execute(m, controller.signal, child, async manifest => {
			await check(manifest);
			if (ready) return;
			if (Number(process.versions.node.split(".")[0]) < 22) throw Error("Use Node 24");
			if (!existsSync("node_modules/tsx")) throw Error("Install dependencies first");
			const { chromium } = await import("playwright-core");
			const browser = await chromium.launch({
				channel: process.env.HARNESS_BROWSER || (win ? "msedge" : "chrome"),
				timeout: Math.max(1, Math.min(30000, m.deadline - Date.now())),
			});
			m.browser = browser.version();
			await browser.close();
			await register(root, m.seeds, m.id);
			ready = true;
		});
		await rebuild([resolve(m.dir)]);
		if (m.status !== "complete") process.exitCode = 1;
	} finally {
		await unlock();
	}
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
