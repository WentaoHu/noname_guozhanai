/* global ds */
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join as pathJoin } from "node:path";
import { test as register } from "node:test";
import { parseOptions, formatHelp } from "../../../../packages/dedicated-server/runtime/options.mjs";
import { openConfigProbe } from "../../../../packages/dedicated-server/config/probe.mjs";
import { createHost } from "../../../../packages/dedicated-server/host/index.mjs";
import { createRoomConfig } from "../../../../packages/dedicated-server/config/index.mjs";
import { startRuntime } from "../../../../packages/dedicated-server/runtime/index.mjs";
import { runSessions } from "../../../../packages/dedicated-server/session/index.mjs";
import catalog from "../../../../packages/dedicated-server/config/cli-catalog.json" with { type: "json" };
import { launchBrowser } from "../../harness/browser.mjs";
import { dedicated, freePair, launch, main, stop, until } from "../fixtures/services.mjs";
import { closeClients, connect, join, respond, returnClient, select, state as clientState } from "../fixtures/clients.mjs";
import { parseEvent } from "../fixtures/trace.mjs";
import { aliases, cliCases, defaults, help, invalidSettings, mergeCases, packIds } from "./samples.mjs";

const preload = new URL("./observe-host.mjs", import.meta.url).href;
// The integration entry shares isolated matches without registering the CLI suites.
const test = import.meta.main ? register : () => {};
const suite = process.argv[2];
const version = (settings = {}, revision = 0, schemaVersion = 1) => ({ schemaVersion, profileId: "default", revision, settings });
const always = () => {};
const includes = (value, expected) => {
	for (const [key, entry] of Object.entries(expected)) {
		if (entry && typeof entry === "object" && !Array.isArray(entry)) includes(value[key], entry);
		else assert.deepEqual(value[key], entry, key);
	}
};

async function sandbox(t) {
	const dir = await mkdtemp("dist/ds-config-");
	const controller = new AbortController();
	const browser = await launchBrowser();
	const scope = {
		browser, signal: controller.signal, clients: new Set(), services: new Set(),
		wait: (read, label, ms) => until(read, label, ms, controller.signal),
		abort: error => controller.abort(error),
	};
	t.after(async () => {
		controller.abort(Error("测试完毕"));
		try {
			await Promise.allSettled([...scope.services].map(stop)).then(results => {
				for (const result of results) if (result.status === "rejected") throw result.reason;
			});
		} finally {
			await browser.close();
			await rm(dir, { recursive: true, force: true });
		}
	});
	const appData = pathJoin(process.cwd(), dir);
	const profile = pathJoin(appData,
		...(process.platform === "win32" ? ["NonameGuozhan"] : ["noname-guozhan"]), "dedicated-server", "profiles", "default.json");
	const env = { XDG_DATA_HOME: appData, LOCALAPPDATA: appData, DS_SAMPLE: "0" };
	// The Windows and Linux default-path checks must use an isolated data directory.
	assert.ok(["win32", "linux"].includes(process.platform));
	return { dir, env, profile, scope };
}

async function start(box, argv) {
	const log = pathJoin(box.dir, "engine.jsonl");
	await writeFile(log, "");
	const events = [];
	const service = await dedicated(box.scope, 2, undefined, {
		roomArgs: argv, imports: [preload], env: { ...box.env, DS_CONFIG_OBSERVATIONS: log },
		onEvent: event => events.push(event),
	});
	return { service, log, events, scope: box.scope };
}

async function shutdown({ service, scope }) {
	await stop(service);
	scope.services.delete(service);
}

function evidence(match, kind, roomId, count = 1) {
	return match.scope.wait(async () => {
		const rows = (await readFile(match.log, "utf8")).trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
		const error = rows.find(row => row.kind === "error");
		if (error) throw Error(error.message);
		const found = rows.filter(row => row.kind === kind && row.roomId === roomId);
		return found.length >= count && found;
	}, kind, 45000);
}

async function enter(match, returning = [], beforeStart) {
	const { scope, service } = match;
	const { roomId } = service.trace.current;
	const [armed] = await evidence(match, "armed", roomId);
	assert.equal(armed.players, 8);
	assert.equal(armed.turns, 0);
	assert.equal(armed.hasRound, false);
	const clients = [];
	for (let index = 0; index < 2; index++) {
		const client = returning[index] ? await returnClient(returning[index]) : await connect(scope, service.endpoint, "配置客机" + index);
		clients.push(client);
		await join(client, roomId, index === 1);
		if (index === 0) {
			await scope.wait(() => service.trace.joined === 1, "一位真人入座");
			assert.equal(service.trace.phase, "waiting");
		}
	}
	if (beforeStart) await beforeStart(clients);
	await scope.wait(() => service.trace.phase === "playing", "两真人自动开局");
	const [roster] = await evidence(match, "roster", roomId);
	const [pile] = await evidence(match, "pile", roomId);
	const choices = await evidence(match, "choice", roomId, 8);
	const started = match.events.filter(event => event.roomId === roomId && event.type === "started");
	assert.equal(started.length, 1);
	assert.deepEqual([started[0].humans, started[0].ai], [2, 6]);
	assert.equal(pile.exact, true, "实际成牌与对应原堆、牌堆规则不一致");
	if (!beforeStart) assert.equal(pile.mode, armed.settings.guozhan_mode);
	assert.ok(pile.size > 100);
	assert.equal(choices.length, 8);
	const offered = choices.flatMap(choice => choice.candidates);
	assert.equal(new Set(offered).size, offered.length);
	for (const choice of choices) {
		assert.ok(choice.pairs > 0, "每席候选须有合法搭配");
		if (!beforeStart) assert.equal(choice.count, Number(armed.settings.choice_num));
		assert.equal(choice.candidates.length, Math.min(choice.count, Math.max(2, Math.floor(choice.available / choice.seats))));
		assert.ok(choice.candidates.every(id => roster.prepared.includes(id)));
	}
	const candidateSets = choices.map(choice => [...choice.candidates].sort().join(","));
	for (const client of clients) {
		await client.page.waitForFunction(sets => {
			if (!ds._status.imchoosing || !ds.ui.arena.classList.contains("choose-character")) return false;
			return sets.includes(ds.ui.dialog?.buttons?.map(button => button.link).sort().join(","));
		}, candidateSets, { timeout: 25000 });
	}
	console.log("实际对局", JSON.stringify({
		generation: armed.generation, revisions: match.events.filter(event => event.type === "waiting" && event.roomId === roomId && event.joined === 0)
			.map(event => [event.revision, event.appliedRevision, event.temporaryPaths]),
		mode: pile.mode, pile: pile.size, yingbian: pile.yingbian, lianheng: pile.lianheng,
		packs: [...new Set(roster.names.map(({ pack }) => pack))], eligible: roster.names.length, active: roster.active,
		candidates: choices.map(choice => choice.candidates.length),
	}));
	return { clients, roomId, armed, roster, pile, choices, offered };
}

function packs(result, ids, standard = true) {
	const actual = new Set(result.roster.names.map(({ pack }) => pack));
	const expected = new Set(ids);
	if (standard) {
		expected.add("guozhan_default");
		expected.add("guozhan_han");
	}
	if (result.armed.settings.guozhanPool.factions.jin && standard) expected.add("guozhan_hanjin_jin");
	assert.deepEqual(actual, expected);
	for (const pack of expected) assert.ok(result.roster.names.some(name => name.pack === pack));
}

function filterJin(result, enabled) {
	const jin = result.roster.names.filter(name => name.factions.includes("jin"));
	assert.equal(jin.length > 0, enabled);
	if (enabled) {
		assert.ok(jin.some(({ id }) => id === "gz_hanjin_jin_simayi"));
	} else {
		assert.ok(result.offered.every(id => !id.startsWith("gz_hanjin_jin_")));
	}
	return jin;
}

async function verifyMatch(box, argv, verify) {
	const match = await start(box, argv);
	const result = await enter(match);
	await verify(result, match);
	await shutdown(match);
	await closeClients(result.clients);
}

async function file(box, name, settings, revision, schemaVersion) {
	const path = pathJoin(box.dir, name + ".json");
	await writeFile(path, JSON.stringify(version(settings, revision, schemaVersion)));
	return path;
}

async function invocation(box, args, { inject = false, ports } = {}) {
	const [web, lobby] = ports ?? await freePair();
	const log = pathJoin(box.dir, "failure.jsonl");
	const cmd = [...args, "--web-port", String(web), "--lobby-port", String(lobby)];
	const service = launch(box.scope, main, cmd, {
		env: { ...box.env, DS_CONFIG_OBSERVATIONS: log, ...(inject && { DS_CONFIG_FAIL_APPLICATION: "1" }) },
		execArgv: [ "--import", preload ],
	});
	service.expectedExit = true;
	let stdout = "", stderr = "";
	service.child.stdout.on("data", chunk => stdout += chunk);
	service.child.stderr.on("data", chunk => stderr += chunk);
	const status = await box.scope.wait(() => service.child.exitCode !== null || service.child.signalCode !== null, "进程退出", 90000)
		.then(() => service.closed);
	await stop(service);
	box.scope.services.delete(service);
	return { ...status, stdout, stderr, events: stdout.split("\n").flatMap(line => parseEvent(line) ?? []) };
}

async function rejected(box, args, code, options) {
	const result = await invocation(box, args, options);
	assert.equal(result.code, 1, result.stdout + result.stderr);
	const error = result.events.find(event => event.type === "error");
	assert.equal(error?.code, code, result.stdout + result.stderr);
	assert.ok(!result.events.some(event => ["waiting", "started", "ended"].includes(event.type)));
	assert.ok(!result.stderr.includes("异常中断"));
	return error;
}

export { sandbox, start, shutdown, evidence, enter, draw, leaveDead, respondWhilePlaying, filterJin, file };

test("T23 离线解析复用 F1 的有效值、别名和正反例", () => {
	for (const { argv, patch, controls, error } of cliCases) {
		if (error) assert.throws(() => parseOptions(argv), { code: error }, argv.join(" "));
		else {
			const result = parseOptions(argv);
			if (controls) includes(result, controls);
			if (patch) assert.deepEqual(result.patch ?? {}, patch);
		}
	}
	assert.deepEqual(Object.keys(catalog.aliases).sort(), Object.keys(aliases).sort());
	for (const name of Object.keys(aliases)) assert.deepEqual(new Set(catalog.aliases[name]), new Set(aliases[name]), name);
	for (const text of [...Object.keys(catalog.aliases), ...catalog.decks, help.temporary, help.save, "CLI >"]) assert.ok(formatHelp().includes(text));
});

test("生产投影、传统缺省、合并样例与受控等待期应用", { skip: suite && !["apply", "catalog"].includes(suite) }, async t => {
	const [webPort, lobbyPort] = await freePair();
	const directory = await mkdtemp("dist/ds-probe-");
	const options = { ...parseOptions([]), webPort, lobbyPort };
	const runtime = await startRuntime({ options, emit: always });
	t.after(async () => {
		await runtime.stop();
		await rm(directory, { recursive: true, force: true });
	});
	const probe = await openConfigProbe(runtime);
	const { projection } = probe;
	const offline = {
		decks: projection.fields.guozhan_mode.values, choices: projection.fields.choice_num.values,
		aliases: projection.aliases, characterIds: projection.catalogs.characterIds,
	};
	if (suite === "catalog") {
		const lines = Object.entries(offline).map(([key, value]) => "\t" + JSON.stringify(key) + ": " + JSON.stringify(value));
		await writeFile(new URL("../../../../packages/dedicated-server/config/cli-catalog.json", import.meta.url),
			"{\n" + lines.join(",\n") + "\n}\n");
		await probe.close();
		return;
	}
	assert.deepEqual(offline, catalog, "CLI 离线目录需与干净联机页同步");
	for (const { file: base, patch, expect, effective } of mergeCases) {
		const configPath = pathJoin(directory, "sample.json");
		// F2 validates the file before applying the CLI patch; the sample with
		// standard disabled still needs enough base generals for eight seats.
		const valid = globalThis.structuredClone(base);
		if (valid.guozhanPool?.packs?.guozhan_default === false) {
			Object.assign(valid.guozhanPool.packs, Object.fromEntries(aliases.zhenshibianquan.map(id => [id, true])));
		}
		await writeFile(configPath, JSON.stringify(version(valid)));
		const config = await createRoomConfig({ ...probe, configPath, patch }).read();
		includes(config.settings, expect ?? {});
		if (effective) includes(config.effective, effective);
	}
	const configPath = pathJoin(directory, "default.json");
	await writeFile(configPath, JSON.stringify(version({})));
	const profile = patch => createRoomConfig({ ...probe, configPath, patch }).read();
	const base = await profile({});
	// Browser builds can enumerate the same default packs in a different order.
	assert.deepEqual(base.settings.cardPack.toSorted(), ["extra", "standard"]);
	includes(base.settings, { ...defaults, characterPack: base.settings.characterPack, cardPack: base.settings.cardPack });
	const next = await profile({ choice_num: "8", viewnext: true, initshow_draw: "off", aozhan: false, zhulian: false,
		change_card: true, choose_timeout: "10", zhinang_tricks: ["guohe"], observe: false });
	const recreation = await profile({ banned: ["gz_caocao"], mount_combine: true });
	const context = await runtime.browser.newContext();
	const host = await createHost({ ...runtime, context, options, generation: 1, roomConfig: base });
	try {
		assert.equal(host.appliedRevision, 0);
		assert.equal((await host.applyConfig(next)).value.status, "applied");
		assert.equal((await host.applyConfig(recreation)).value.status, "rejoinRequired");
		await assert.rejects(host.start(), { code: "APPLY_FAILED", path: "appliedRevision" });
		const actual = await context.pages()[0].evaluate(async () => {
			const { lib, get } = await import("/noname.js");
			return [lib.configOL.choice_num, lib.configOL.choose_timeout, get.zhinangs(false), get.is.mountCombined(), lib.configOL.observe];
		});
		assert.deepEqual(actual, ["8", "10", ["guohe"], false, false]);
	} finally {
		await host.dispose();
		await context.close();
		await probe.close();
	}
});

test("T29–T32 真实双客：移交、管理员退房后重入、保存生效立即开局", { skip: suite !== "roles", timeout: 180000 }, async t => {
	const [webPort, lobbyPort] = await freePair();
	const options = { ...parseOptions([]), webPort, lobbyPort, startPolicy: "confirm-first" };
	const directory = await mkdtemp("dist/ds-roles-");
	const stop = new AbortController();
	const clients = new Set();
	const events = [];
	let probe, runtime, session, host, owner, adapter, scope;
	t.after(async () => {
		stop.abort();
		try {
			await session;
		} finally {
			await closeClients([...clients]);
			await probe?.close();
			await runtime?.stop();
			await rm(directory, { recursive: true, force: true });
		}
	});
	const configPath = pathJoin(directory, "default.json");
	await writeFile(configPath, JSON.stringify(version({})));
	runtime = await startRuntime({ options, signal: stop.signal, emit: always });
	probe = await openConfigProbe(runtime);
	const profile = createRoomConfig({ ...probe, configPath });
	session = runSessions({
		runtime, options, profile, signal: runtime.signal, emit: event => events.push(event),
		async createHost(args) {
			host = await createHost(args);
			[owner] = args.context.pages();
			return host;
		},
		onControl(control, identity) {
			adapter = control;
			scope = identity;
		},
	});
	void session.catch(error => stop.abort(error));
	const wait = (read, label) => until(read, label, 45000, runtime.signal);
	const firstRoom = await wait(() => events.find(event => event.type === "waiting"), "首局等待");
	const endpoint = { origin: runtime.origin, lobby: runtime.lobby };
	const clientScope = { browser: runtime.browser, signal: runtime.signal, clients };
	const first = await connect(clientScope, endpoint, "首名真人");
	const second = await connect(clientScope, endpoint, "第二名真人");
	await join(first, firstRoom.roomId);
	await join(second, firstRoom.roomId);
	await wait(() => events.some(event => event.type === "waiting" && event.joined === 2), "两名真人入座");
	const { seatIds: [firstSeat, secondSeat] } = await host.controlMembers();
	let id = 0;
	const request = (seatId, command) => adapter.request(seatId,
		{ ...scope, requestId: "browser-" + ++id, baseRevision: 0, ...command });
	assert.equal((await adapter.read(firstSeat)).value.canManage, true);
	assert.equal((await request(secondSeat, { action: "confirm" })).error.code, "FORBIDDEN");
	assert.equal((await request(firstSeat, { action: "transfer", targetSeatId: secondSeat })).ok, true);
	const { editId } = (await request(secondSeat, { action: "beginEdit" })).value.snapshot;
	await second.page.evaluate(() => {
		ds.game.send("startGame");
		ds.game.send("restartRoom");
		ds.game.send("changeRoomConfig", { choice_num: "5" });
		ds.game.send("changeNumConfig", 4, 1, true);
	});
	assert.deepEqual(await owner.evaluate(async () => {
		const { game, lib, _status } = await import("/noname.js");
		return [game.connectPlayers[0].playerid === game.onlinezhu, lib.configOL.choice_num, lib.configOL.number, _status.waitingForPlayer];
	}), [true, "7", 8, true]);
	await second.page.close();
	await wait(async () => (await adapter.read(firstSeat)).value?.canManage, "管理员退房和自动移交");
	assert.equal((await request(secondSeat, { action: "commit", editId, changes: { choice_num: "8" } })).error.code, "FORBIDDEN");
	assert.equal((await adapter.read(firstSeat)).value.editing, false);
	const rejoined = await connect(clientScope, endpoint, "第二名真人");
	await join(rejoined, firstRoom.roomId);
	const { editId: nextEdit } = (await request(firstSeat, { action: "beginEdit" })).value.snapshot;
	const saved = await request(firstSeat, { action: "commit", editId: nextEdit, changes: { choice_num: "8" } });
	assert.equal(saved.value.status, "applied");
	assert.equal(saved.value.snapshot.appliedRevision, 1);
	assert.equal(JSON.parse(await readFile(configPath, "utf8")).settings.choice_num, "8");
	await wait(() => events.some(event => event.type === "started"), "人数不变化时从保存直接开局");
	const expected = [firstRoom.roomId, 2, 6];
	assert.deepEqual(events.filter(event => event.type === "started").map(event => [event.roomId, event.humans, event.ai]), [expected]);
	await Promise.all([first, rejoined].map(({ page }) => page.waitForFunction(() =>
		ds._status.imchoosing && ds.ui.arena.classList.contains("choose-character"))));
	for (const { page } of [first, rejoined]) {
		assert.deepEqual(await page.evaluate(() => [ds.lib.configOL.choice_num, !!ds.game.onlinezhu]), ["8", false]);
	}
});

test("T17–T23 缺省开局、CLI 牌堆、分包和候选", { skip: suite && suite !== "games" }, async t => {
	const box = await sandbox(t);
	await verifyMatch(box, [], result => {
		packs(result, []);
		assert.equal(result.pile.mode, "normal");
		assert.equal(result.armed.settings.choice_num, "7");
		assert.equal(result.roster.names.length, 75);
	});
	await assert.rejects(readFile(box.profile), { code: "ENOENT" });
	await verifyMatch(box, ["--deck", "yingbian", "--packs", "buchen,bingqing"], result => {
		packs(result, [...aliases.buchen, ...aliases.bingqing]);
		assert.equal(result.pile.mode, "yingbian");
		assert.ok(result.pile.yingbian);
		filterJin(result, false);
	});
	await verifyMatch(box, ["--deck", "hanjin", "--packs", "all", "--jin"], result => {
		packs(result, packIds.filter(id => id !== "guozhan_default"));
		assert.ok(result.pile.yingbian && result.pile.lianheng && result.pile.slots);
		assert.ok(filterJin(result, true).some(name => name.factions.length > 1));
		assert.deepEqual(result.roster.withJun, []);
		assert.deepEqual(result.roster.wild, []);
	});
	await verifyMatch(box, ["--packs", "bq_shi,shi", "--choice", "8"], result => {
		packs(result, aliases.bq_shi.concat(aliases.shi));
		assert.ok(result.choices.every(choice => choice.candidates.length === 8));
	});
	await verifyMatch(box, ["--deck", "old", "--packs", "buchen_shang", "--choice", "5", "--banned", "gz_caocao"], result => {
		packs(result, aliases.buchen_shang);
		assert.ok(!result.roster.names.some(name => name.id === "gz_caocao"));
		assert.ok(!result.offered.includes("gz_caocao"));
		assert.equal(result.pile.size, 111);
		assert.ok(!result.pile.yingbian);
	});
});

test("T18–T23 汉晋切换、固定牌堆限制、势力和容量", { skip: suite && suite !== "rules" }, async t => {
	const box = await sandbox(t);
	const rules = await file(box, "rules", {
		guozhan_mode: "hanjin", choice_num: "6", banned: ["gz_caocao"], bannedcards: ["sha"],
		separatism: true, mount_combine: true, shenInGuozhan: true, characterPack: ["mode_guozhan"], cardPack: [],
		guozhanPool: {
			factions: { jin: true, han: false }, packs: { guozhan_buchen_shang: true }, wild: true, jun: true,
			commanders: false, hanjinLordDisabled: { gz_hj_dragon_phoenix: true },
		},
	}, 2);
	await verifyMatch(box, ["--config", rules, "--deck", "hanjin_shibei", "--packs", "buchen,buchen_shang", "--banned="], result => {
		assert.equal(result.pile.mode, "hanjin_shibei");
		assert.ok(!result.pile.yingbian && result.pile.lianheng && result.pile.slots);
		assert.ok(result.pile.names.includes("sha"), "汉晋固定堆保留被通用禁卡指定的杀");
		assert.ok(!result.pile.names.includes("tongque") && !result.pile.names.includes("gz_hj_dragon_phoenix"));
		assert.ok(result.roster.names.some(name => name.id === "gz_caocao"));
		assert.ok(result.roster.withJun.length > 0 && result.roster.wild.length === 2);
		assert.ok(result.roster.separatism && result.roster.mountCombined);
		assert.ok(result.roster.names.every(name => name.factions.some(faction => faction !== "han")));
		filterJin(result, false);
		assert.equal(result.armed.settings.guozhanPool.commanders, false);
	});
	await verifyMatch(box, ["--config", rules], result => {
		filterJin(result, true);
		assert.ok(result.pile.yingbian, "恢复汉晋应变后应有应变标签");
		assert.ok(result.pile.names.includes("tongque"), JSON.stringify(result.pile.names));
	});
	await verifyMatch(box, ["--config", rules, "--no-jin"], result => filterJin(result, false));
	const noAdaptation = await file(box, "no-adaptation", { guozhanPool: { hanjinAdaptation: false } });
	await verifyMatch(box, ["--config", noAdaptation, "--deck", "hanjin", "--packs", "bingqing,zhenshibianquan", "--jin", "--choice", "9"], result => {
		filterJin(result, false);
		packs(result, [...aliases.bingqing, ...aliases.zhenshibianquan]);
		assert.ok(!result.pile.yingbian && result.pile.lianheng);
	});
	const reduced = await file(box, "reduced", { bannedcards: ["sha"], guozhanPool: {
		factions: { shu: false, wu: false, qun: false, han: false },
		packs: { guozhan_zhen: true }, jilinqianyi: true,
	} });
	await verifyMatch(box, ["--config", reduced, "--choice", "10"], result => {
		assert.ok(result.choices.some(choice => choice.candidates.length < 10));
		assert.ok(!result.pile.names.includes("sha") && result.pile.names.includes("jilinqianyi"));
		assert.ok(result.roster.names.every(name => name.factions.includes("wei")));
	});
});

test("T26 默认档和双显式档保存一次，重启读回，关闭的标准包保持关闭", { skip: suite && suite !== "storage" }, async t => {
	const box = await sandbox(t);
	await verifyMatch(box, ["--packs", "buchen", "--save-config"], result => packs(result, aliases.buchen));
	const defaultBytes = await readFile(box.profile, "utf8");
	const saved = JSON.parse(defaultBytes);
	assert.equal(saved.revision, 1);
	assert.ok(saved.settings.guozhanPool.packs.guozhan_default);
	await verifyMatch(box, [], (result, match) => {
		packs(result, aliases.buchen);
		assert.deepEqual(match.events.find(event => event.type === "waiting").temporaryPaths, []);
	});
	assert.equal(await readFile(box.profile, "utf8"), defaultBytes);

	const a = await file(box, "family-a", { guozhanPool: { packs: { guozhan_default: false, guozhan_zhen: true, guozhan_quan: true } } }, 4);
	const b = await file(box, "family-b", { choice_num: "5" }, 8);
	const bBytes = await readFile(b, "utf8");
	await verifyMatch(box, ["--config", a, "--packs", "buchen,buchen_shang", "--save-config"], result =>
		packs(result, ["guozhan_zhen", "guozhan_quan", ...aliases.buchen], false));
	const aBytes = await readFile(a, "utf8");
	assert.equal(JSON.parse(aBytes).revision, 5);
	assert.equal(JSON.parse(await readFile(a + ".bak", "utf8")).revision, 4);
	await verifyMatch(box, ["--config", a, "--packs", "all"], result => {
		packs(result, packIds.filter(id => id !== "guozhan_default"));
		filterJin(result, false);
		assert.deepEqual(result.roster.withJun, []);
		assert.deepEqual(result.roster.wild, []);
	});
	await verifyMatch(box, ["--config", a], result => packs(result, ["guozhan_zhen", "guozhan_quan", ...aliases.buchen], false));
	await verifyMatch(box, ["--config", b], result => {
		packs(result, []);
		assert.equal(result.armed.settings.choice_num, "5");
	});
	assert.equal(await readFile(a, "utf8"), aBytes);
	assert.equal(await readFile(b, "utf8"), bBytes);
	assert.equal(await readFile(box.profile, "utf8"), defaultBytes);
});

test("T27 非法参数、无副作用帮助、损坏/未来档、升级、写失败及已保存未应用", { skip: suite && suite !== "errors" }, async t => {
	const box = await sandbox(t);
	const filePath = await file(box, "errors", {}, 4);
	const legal = await readFile(filePath, "utf8");
	const { reserve, release } = await import("../fixtures/services.mjs");
	const server = await reserve();
	try {
		const occupied = server.address().port;
		const [, lobby] = await freePair();
		const result = await invocation(box, ["--help", "--config", filePath + ".missing", "--save-config"], { ports: [occupied, lobby] });
		assert.equal(result.code, 0, result.stdout + result.stderr);
		assert.equal(result.events.length, 0);
		assert.ok(result.stdout.includes(help.temporary));
		assert.equal(await readFile(filePath, "utf8"), legal);
	} finally {
		await release(server);
	}
	for (const entry of cliCases.filter(item => item.error)) {
		await rejected(box, ["--config", filePath, "--save-config", ...entry.argv], entry.error);
	}
	assert.equal(await readFile(filePath, "utf8"), legal);
	await rejected(box, ["--config", filePath + ".missing"], "NOT_FOUND");
	for (const [settings, code] of invalidSettings) {
		const invalid = await file(box, "invalid", settings);
		await rejected(box, ["--config", invalid], code);
	}
	const insufficient = await file(box, "insufficient", { banned: catalog.characterIds });
	await rejected(box, ["--config", insufficient, "--save-config"], "NO_PAIRS");
	const invalidJson = pathJoin(box.dir, "invalid-json.json");
	await writeFile(invalidJson, "{");
	await rejected(box, ["--config", invalidJson, "--save-config"], "TYPE");
	assert.equal(await readFile(invalidJson, "utf8"), "{");
	const future = await file(box, "future", {}, 3, 99);
	await rejected(box, ["--config", future, "--save-config"], "VERSION");
	const old = await file(box, "old", { guozhanPool: { packs: { guozhan_single: true } } }, 3, 0);
	await verifyMatch(box, ["--config", old, "--save-config"], result => packs(result, ["guozhan_buchen_xia"]));
	assert.equal(JSON.parse(await readFile(old, "utf8")).schemaVersion, 1);

	await mkdir(filePath + ".lock");
	await rejected(box, ["--config", filePath, "--save-config", "--choice", "8"], "WRITE_FAILED");
	assert.equal(await readFile(filePath, "utf8"), legal);
	await rm(filePath + ".lock", { recursive: true });

	const error = await rejected(box, ["--config", filePath, "--save-config", "--choice", "8"], "APPLY_FAILED", { inject: true });
	assert.equal(error.revision, 5);
	assert.ok(error.message.includes("已保存版本 5，未生效"));
	assert.equal(JSON.parse(await readFile(filePath, "utf8")).settings.choice_num, "8");
	assert.equal(await readFile(filePath + ".bak", "utf8"), legal);
	await verifyMatch(box, ["--config", filePath], result => assert.equal(result.armed.settings.choice_num, "8"));
});

async function state(client) {
	try {
		return await clientState(client);
	} catch (cause) {
		const { failed, crashed, dialog, rawExceptionStack, exceptionStack } = client.report;
		throw Error(JSON.stringify({ failed, crashed, dialog, detail: rawExceptionStack || exceptionStack }), { cause });
	}
}

async function draw(match, round) {
	await Promise.all(round.clients.map(select));
	await match.scope.wait(async () => (await Promise.all(round.clients.map(state))).every(s => s.seats.length === 8 && s.hand), "两客实际发到起手牌");
}

async function respondWhilePlaying(clients) {
	const states = await Promise.all(clients.map(state));
	await Promise.all(clients.map((client, i) => {
		const seat = states[i];
		return seat.choosing && !seat.dead && !seat.over ? respond(client) : false;
	}));
	return states;
}

async function leaveDead(match, round) {
	await writeFile(match.log + ".end", round.roomId + "\nallHumansDeadAndLeft");
	await match.scope.wait(async () => (await respondWhilePlaying(round.clients)).every(s => s.dead && !s.over),
		"两席真实阵亡仍留房", 60000);
	assert.equal(match.service.trace.phase, "playing");
	await closeClients([round.clients[0]]);
	const observing = await state(round.clients[1]);
	assert.ok(observing.dead && observing.connected && !observing.over);
	assert.equal(match.service.trace.phase, "playing");
	await closeClients([round.clients[1]]);
}

async function rebuilt(match, round, reason, revision = 3, paths = [
	"guozhan_mode", "choice_num", ...aliases.buchen.map(id => "guozhanPool.packs." + id),
]) {
	await match.scope.wait(() => match.service.trace.phase === "waiting" && match.service.trace.current.generation === 2, "重建", 1200000);
	assert.deepEqual(match.events.filter(event => event.roomId === round.roomId && event.type === "ended").map(event => event.reason), [reason]);
	const newId = match.service.trace.current.roomId;
	assert.notEqual(newId, round.roomId);
	for (const event of match.events.filter(event => event.type === "waiting")) {
		assert.equal(event.revision, revision);
		assert.equal(event.appliedRevision, revision);
		assert.deepEqual(event.temporaryPaths, paths);
	}
	return newId;
}

for (const reason of ["normal", "allHumansDeadAndLeft"]) {
	test("T24/T25 " + reason + " 后下一局继承覆盖和已保存版本", { skip: suite && suite !== reason }, async t => {
		const box = await sandbox(t);
		const base = await file(box, "continue", {
			guozhan_mode: "old", choose_timeout: "90", guozhanPool: { packs: { guozhan_shi: true } },
		}, 3);
		const bytes = await readFile(base, "utf8");
		const match = await start(box, ["--config", base, "--deck", "yingbian", "--packs", "buchen", "--choice", "8"]);
		const first = await enter(match);
		await draw(match, first);
		const seats = (await Promise.all(first.clients.map(state)))[0].seats;
		if (reason === "normal") {
			await writeFile(match.log + ".end", first.roomId + "\nnormal");
			await match.scope.wait(async () => {
				const states = await respondWhilePlaying(first.clients);
				return states.every(s => s.over && s.result);
			}, "双客收到正常结算", 60000);
		} else {
			await leaveDead(match, first);
		}
		await rebuilt(match, first, reason);
		const second = await enter(match, reason === "normal" ? first.clients : []);
		assert.deepEqual(second.armed.settings, first.armed.settings);
		assert.ok(second.pile.yingbian && second.choices.every(choice => choice.count === 8));
		packs(second, ["guozhan_shi", ...aliases.buchen]);
		await draw(match, second);
		assert.ok((await state(second.clients[0])).seats.every(id => !seats.includes(id)));
		await shutdown(match);
		await closeClients(second.clients);
		assert.equal(await readFile(base, "utf8"), bytes);

		await verifyMatch(box, ["--config", base], result => {
			assert.equal(result.pile.mode, "old");
			assert.equal(result.armed.settings.choice_num, "7");
			packs(result, aliases.shi);
		});

		if (reason === "allHumansDeadAndLeft") {
			const saved = await start(box, ["--config", base, "--packs", "buchen", "--save-config"]);
			const savedBytes = await readFile(base, "utf8");
			assert.equal(JSON.parse(savedBytes).revision, 4);
			const before = await enter(saved);
			await draw(saved, before);
			await leaveDead(saved, before);
			await rebuilt(saved, before, reason, 4, []);
			const after = await enter(saved);
			packs(after, ["guozhan_shi", ...aliases.buchen]);
			assert.equal(await readFile(base, "utf8"), savedBytes);
			assert.equal(await readFile(base + ".bak", "utf8"), bytes);
			await shutdown(saved);
			await closeClients(after.clients);
		}
	});
}
