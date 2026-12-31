// DS-00. Run from the repository root after test:guozhan:prepare.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { launchBrowser } from "../harness/browser.mjs";

const host = "127.0.0.1";
let web, server, browser, origin, lobby, stage;
const errors = [];
let mismatches = 0;
function log(label, data) {
	stage = label;
	console.log(label, JSON.stringify(data));
}

// Same entry points as online.mjs, without any option to join an existing lobby.
async function start() {
	const { preview } = createRequire(resolve("apps/core/package.json"))("vite");
	web = await preview({ configFile: false, build: { outDir: resolve("dist/web") }, preview: { host, port: 0 } });
	origin = "http://" + host + ":" + web.httpServer.address().port;
	server = spawn(process.execPath, ["--import", "tsx", "packages/server/src/index.ts"], {
		env: { ...process.env, NONAME_TEST_LOBBY_HOST: host },
		stdio: ["ignore", "inherit", "inherit", "ipc"],
	});
	const [port] = await Promise.race([
		once(server, "message"),
		once(server, "exit").then(() => { throw Error("Lobby exited before listening"); }),
	]);
	assert.ok(Number.isInteger(port) && port > 0);
	lobby = host + ":" + port;
	browser = await launchBrowser();
	log("runtime", { origin, lobby, node: process.version, browser: browser.version() });
}

// Room IDs can be online keys. Keep credentials, nicknames and choice data out of output.
async function observe(options) {
	if (window.audit) return;
	const { game, lib, ui, _status: status, get } = await import("/noname.js");
	window.audit = { game, lib, ui, status, get, recent: [], results: [], deaths: [] };
	if (options) {
		lib.config.version = lib.version;
		lib.config.connect_nickname = options.name;
		lib.config.last_ip = options.lobby;
		lib.config.connect_mode = "guozhan";
		lib.config.mode_config.guozhan.connect_player_number = "8";
	}
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (!event) return;
		audit.recent.push(event.name);
		if (audit.recent.length > 8) audit.recent.shift();
	});
	lib.hooks.checkDie.push((event, player) => {
		if (game.dead.includes(player)) audit.deaths.push(player.playerid);
	});
	lib.onover.push(result => audit.results.push(result));
}

// Observe the real gateway frames, independently of the engine's own state.
const wire = new WeakMap();
async function connect(name) {
	const page = await browser.newPage();
	let notify;
	const frames = { joined: [], left: [], selfclose: new Promise(resolve => { notify = resolve; }) };
	wire.set(page, frames);
	page.on("websocket", socket => {
		socket.on("framereceived", ({ payload }) => {
			if (typeof payload !== "string" || !payload.startsWith("[")) return;
			const [type, id] = JSON.parse(payload);
			if (type === "onconnection") frames.joined.push(id);
			if (type === "onclose") frames.left.push(id);
			if (type === "selfclose") notify();
		});
	});
	page.on("pageerror", error => errors.push(error.stack));
	page.on("crash", () => errors.push("Browser page crashed"));
	page.on("dialog", dialog => dialog.dismiss());
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin, { waitUntil: "domcontentloaded" });
	const button = page.locator('#splash > div[link="connect"]');
	await button.waitFor();
	await page.evaluate(observe, { name, lobby });
	await button.click();
	await page.locator(".connect-address-actions").getByText("连接", { exact: true }).click();
	await page.waitForFunction(() => !!window.audit?.ui.createRoomButton);
	return page;
}

async function createRoom(page) {
	await page.evaluate(() => audit.ui.createRoomButton.click());
	await page.waitForFunction(() => {
		const menu = audit.ui.connectMenuContainer;
		const button = menu?.querySelector(".menu-start-button");
		return audit.status.creatingroom && button && !menu.classList.contains("hidden") &&
			!button.animating && !button.classList.contains("dim");
	});
	await page.evaluate(() => audit.ui.connectMenuContainer.querySelector(".menu-start-button").click());
	await page.waitForSelector(".connectbutton1");
	await page.evaluate(observe);
	await page.waitForFunction(() => window.audit?.status.waitingForPlayer && audit.ui.connectStartButton);
	const config = await page.evaluate(() => {
		const { lib, game } = audit;
		return { mode: lib.configOL.mode, seats: lib.configOL.number, deck: lib.configOL.guozhan_mode,
			version: lib.version, protocol: lib.versionOL, ownerKey: game.roomId === game.onlineKey };
	});
	log("room", config);
	assert.equal(config.mode, "guozhan");
	assert.equal(config.seats, 8);
	assert.ok(config.ownerKey);
	return page.evaluate(() => audit.game.roomId);
}

async function enter(key) {
	const page = await connect("同名客机");
	await page.waitForFunction(key => audit.ui.rooms?.some(room => room.key === key), key);
	await page.evaluate(key => audit.ui.rooms.find(room => room.key === key).click(), key);
	await page.waitForSelector(".connectbutton1");
	await page.evaluate(observe);
	await page.waitForFunction(() => !!audit.game.onlineID && audit.game.onlinezhu === false);
	const id = await page.evaluate(() => audit.game.onlineID);
	return { page, id };
}

function seated() {
	const { game, lib } = audit;
	return game.connectPlayers.filter(p => p.playerid && p.ws?.inited && !p.ws.closed &&
		lib.node.clients.includes(p.ws) && !lib.node.observing.includes(p.ws) &&
		p.playerid === p.ws.id && p.ws.id === p.ws.ws.wsid).map(p => p.playerid);
}

async function waiting(page, label, guests) {
	await page.waitForFunction(n => audit.game.connectPlayers?.filter(p => p.playerid && p.ws?.inited).length === n, guests.length);
	const ids = await page.evaluate(seated);
	assert.deepEqual(ids, guests.map(g => g.id));
	const state = await page.evaluate(() => {
		const { game, status, lib } = audit;
		return { waiting: !!status.waitingForPlayer, first: game.connectPlayers[0].playerid, me: game.me?.playerid ?? null,
			admin: game.onlinezhu, clients: lib.node.clients.length, arena: game.players.length };
	});
	log(label, { ...state, humans: new Set(ids).size });
	assert.ok(state.waiting && state.me === null && state.first === "1" && state.admin === "1" && !state.arena);
	assert.equal(new Set(ids).size, guests.length);
}

// Isolated fixtures only. Queue real engine events after the live draft, before initial skills.
// Never write death, auto, connection or over flags. Hold each step for a consistent snapshot.
function queueFixture(ids) {
	const { game, lib, status } = audit;
	const draft = status.event.getParent("chooseCharacter", true, true);
	if (!draft) throw Error("Expected host draft");
	draft.insertAfter(async () => {
		const wait = () => new Promise(resolve => { audit.advance = resolve; });
		while (true) {
			const action = await wait();
			delete audit.advance;
			if (action === "settle") {
				game.showIdentity(true);
				// Give guest A an independent victory even when all three drew allies.
				const winner = lib.playerOL[ids[0]];
				if (winner.isFriendOf(game.me)) winner.identity = "ye";
				game.winner_id = winner.playerid;
				game.checkResult();
				return;
			}
			await lib.playerOL[action].die();
		}
	}, {});
}

async function pick(page) {
	// Exercise the guest's own choice buttons without enabling guest auto.
	await page.evaluate(() => {
		const { status, get, ui } = audit;
		const buttons = status.event.dialog.buttons;
		const pair = get.guozhanSelectDraftPair(buttons.map(b => b.link), { mode: "fallback" });
		for (const id of pair) buttons.find(b => b.link === id).click();
		if (ui.selected.buttons.length === 2) ui.click.ok();
		audit.chosen = pair;
	});
}

async function snapshot(page, ids, label) {
	const state = await page.evaluate(ids => {
		const { game, lib, status } = audit;
		const seats = [...game.players, ...game.dead];
		const read = p => ({
			position: p.dataset.position, dead: game.dead.includes(p), left: p.isOffline(),
			online: p.isOnline(), linked: p.isOnline2(), auto: !!p.isAuto, selected: !!(p.name1 && p.name2),
		});
		return {
			count: seats.length, unique: new Set(seats.map(p => p.playerid)).size,
			indexed: seats.every(p => !!p.playerid && lib.playerOL[p.playerid] === p),
			deaths: audit.deaths.length, ordinaryAI: seats.filter(p => !p.ws && p !== game.me).length,
			local: game.me.playerid !== "1" && !game.me.ws, admin: game.onlinezhu,
			host: read(game.me), auto: !!status.auto, clients: lib.node.clients.length,
			mapped: ids.every(id => lib.playerOL[id]?.ws?.id === id && lib.playerOL[id].ws.ws.wsid === id),
			humans: ids.map(id => read(lib.playerOL[id])), connected: game.ws.readyState === WebSocket.OPEN,
			over: !!status.over, results: audit.results, event: status.event?.name,
		};
	}, ids);
	log(label, state);
	assert.ok(state.count === 8 && state.unique === 8 && state.indexed && state.local && state.mapped);
	assert.ok(state.connected && state.auto && state.ordinaryAI === 5 && state.admin === "1");
	return state;
}

// In the interval after gameStart the waiting list is gone, but randomMapOL
// may not have assigned the player yet. Close from the guest on that exact frame.
async function startGap(owner, a, b) {
	await a.page.evaluate(() => {
		const socket = audit.game.ws;
		socket.addEventListener("message", event => {
			if (event.data === '["gameStart"]') socket.close();
		});
	});
	await owner.evaluate(() => audit.ui.connectStartButton.click());
	await owner.waitForFunction(() => audit.game.players.length === 8 && audit.lib.node.clients.length === 1);
	assert.ok(wire.get(owner).left.includes(a.id));
	const mapping = await owner.evaluate(([a, b]) => {
		const { lib, game, status } = audit;
		return {
			waiting: !!status.waitingForPlayer, seats: game.players.length, aMapped: !!lib.playerOL[a],
			bMapped: lib.playerOL[b]?.ws?.id === b, unconnected: game.players.filter(p => !p.ws).length,
		};
	}, [a.id, b.id]);
	log("guest closed on gameStart", mapping);
	assert.ok(!mapping.waiting && mapping.bMapped);
	await Promise.all([owner, a.page, b.page].map(page => page.close()));
}

async function run(scenario) {
	log("scenario", scenario);
	const owner = await connect("主机");
	const key = await createRoom(owner);
	assert.ok(key);
	await waiting(owner, "empty", []);
	const a = await enter(key);
	await waiting(owner, "one", [a]);
	if (scenario === "disconnect") {
		const temp = await enter(key);
		await waiting(owner, "before exit", [a, temp]);
		await temp.page.evaluate(() => audit.ui.connectStartButton.click());
		await waiting(owner, "exit via button", [a]);
		assert.ok(wire.get(owner).left.includes(temp.id));
		await temp.page.close();
	}
	const b = await enter(key);
	const guests = [a, b];
	const ids = guests.map(g => g.id);
	await waiting(owner, "two", guests);
	assert.ok(ids.every(id => wire.get(owner).joined.includes(id)));
	if (scenario === "transition") return startGap(owner, a, b);
	stage = "draft";
	await owner.evaluate(() => audit.ui.connectStartButton.click());
	await owner.waitForFunction(() => audit.game.me?.playerid && audit.game.players.length === 8 &&
		!audit.ui.auto.classList.contains("hidden"));
	await owner.evaluate(() => { if (!audit.status.auto) audit.ui.click.auto(); });
	for (const { page, id } of guests) {
		await page.waitForFunction(() => audit.status.imchoosing && audit.status.event.dialog?.buttons?.length);
		assert.ok(await page.evaluate(id => !audit.status.auto && audit.game.me.playerid === id, id));
	}
	await owner.waitForFunction(ids => ids.every(id => audit.lib.node.torespond[id] === "_noname_waiting"), ids);
	const draft = await snapshot(owner, ids, "host auto + two guest prompts");
	assert.ok(draft.humans.every(p => p.online && !p.auto && !p.dead && !p.left));
	if (scenario === "disconnect") {
		await a.page.close();
		await owner.waitForFunction(id => audit.lib.playerOL[id].isOffline(), a.id);
		const state = await snapshot(owner, ids, "live guest closed during draft");
		assert.ok(state.humans[0].left && !state.humans[0].dead && state.humans[1].online && !state.over);
		assert.ok(await owner.evaluate(id => audit.lib.node.torespond[id] === "ai", a.id));
		await pick(b.page);
		await owner.waitForFunction(() => audit.game.players.every(p => p.name1 && p.name2) && audit.game.phaseNumber > 0);
		await snapshot(owner, ids, "draft completed after disconnect");
		assert.ok(wire.get(owner).left.includes(a.id));
		const witness = await connect("大厅观察");
		await witness.waitForFunction(key => audit.ui.rooms.some(room => room.key === key), key);
		await owner.close();
		await witness.waitForFunction(key => !audit.ui.rooms.some(room => room.key === key), key);
		await witness.close();
		await wire.get(b.page).selfclose;
		log("owner closed", { selfclose: true, roomRemoved: true });
		await b.page.close();
		return;
	}
	await owner.evaluate(queueFixture, ids);
	await Promise.all(guests.map(g => pick(g.page)));
	await owner.waitForFunction(() => !!audit.advance);
	const selected = await snapshot(owner, ids, "after draft");
	for (const { page } of guests) {
		assert.ok(await page.evaluate(() => !audit.status.auto && audit.game.me.name1 === audit.chosen[0] &&
			audit.game.me.name2 === audit.chosen[1]));
	}
	assert.ok(selected.host.selected && selected.humans.every(p => p.selected && p.online));
	if (scenario === "death") {
		// A separate on/off control after both guests completed their own choices.
		await a.page.evaluate(() => audit.ui.click.auto());
		await owner.waitForFunction(id => audit.lib.playerOL[id].isAuto, a.id);
		const auto = await snapshot(owner, ids, "guest A auto");
		assert.ok(!auto.humans[0].online && auto.humans[0].linked && !auto.humans[0].left && auto.humans[1].online);
		await a.page.evaluate(() => audit.ui.click.auto());
		await owner.waitForFunction(id => audit.lib.playerOL[id].isOnline(), a.id);
		for (const id of [await owner.evaluate(() => audit.game.me.playerid), ...ids]) {
			await owner.evaluate(id => audit.advance(id), id);
			await owner.waitForFunction(id => !!audit.advance && audit.game.dead.includes(audit.lib.playerOL[id]), id);
			const state = await snapshot(owner, ids, "death");
			assert.equal(state.deaths, 1 + state.humans.filter(p => p.dead).length);
			assert.ok(state.host.dead && !state.over && state.humans.every(p => !p.left));
		}
		await a.page.waitForFunction(() => !!audit.ui.exit);
		await a.page.evaluate(() => audit.ui.click.exit());
		await owner.waitForFunction(id => audit.lib.playerOL[id].isOffline(), a.id);
		const first = await snapshot(owner, ids, "one dead guest watching");
		assert.ok(first.humans[0].left && !first.humans[1].left);
		await b.page.close();
		await owner.waitForFunction(id => audit.lib.playerOL[id].isOffline(), b.id);
		const last = await snapshot(owner, ids, "both dead and left");
		assert.ok(ids.every(id => wire.get(owner).left.includes(id)));
		assert.ok(last.humans.every(p => p.dead && p.left) && !last.over);
	} else {
		await owner.evaluate(() => audit.advance("settle"));
		await owner.waitForFunction(() => audit.status.over && audit.results.length);
		const final = await snapshot(owner, ids, "controlled checkResult");
		assert.deepEqual(final.results, [false]);
		for (const { page, id } of guests) {
			await page.waitForFunction(() => audit.status.over);
			const expected = await owner.evaluate(id => {
				const { lib, game } = audit;
				return lib.playerOL[game.winner_id].isFriendOf(lib.playerOL[id]);
			}, id);
			const displayed = await page.evaluate(() => audit.ui.dialog.content.firstChild.innerText);
			assert.ok(["战斗胜利", "战斗失败"].includes(displayed));
			const matches = (displayed === "战斗胜利") === expected;
			if (!matches) mismatches++;
			log("guest result", { expected, displayed, matches });
		}
		await owner.close();
		for (const { page } of guests) {
			await wire.get(page).selfclose;
			await page.waitForFunction(() => audit.game.ws === null);
			assert.ok(await page.evaluate(() => audit.status.over && audit.ui.dialog.isConnected));
		}
		log("owner closed after delivery", { dialogsRetained: 2 });
	}
	await Promise.all([owner, a.page, b.page].map(page => page.close()));
}

let timer;
try {
	await Promise.race([
		(async () => {
			await start();
			for (const scenario of ["transition", "disconnect", "death", "result"]) await run(scenario);
			assert.deepEqual(errors, []);
		})(),
		new Promise((_, reject) => { timer = setTimeout(() => reject(Error("Audit timeout")), 420000); }),
	]);
	log("DS-00 audit complete", { scenarios: 4, guestResultMismatches: mismatches });
} catch (error) {
	console.error(stage, error.stack, errors);
	for (const context of browser?.contexts() ?? []) {
		for (const page of context.pages()) {
			console.error(await page.evaluate(() => window.audit && {
				recent: audit.recent, event: audit.status.event?.name, auto: !!audit.status.auto,
				choosing: !!audit.status.imchoosing, seats: audit.game.players.length,
			}).catch(() => "closed"));
		}
	}
	process.exitCode = 1;
} finally {
	clearTimeout(timer);
	try {
		await browser?.close();
	} finally {
		server?.kill();
		await web?.close();
	}
}
