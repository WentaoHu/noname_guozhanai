// Preload for the local acceptance runner. No production entry loads this file.
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const main = fileURLToPath(new URL("../../../../packages/dedicated-server/main.mjs", import.meta.url));
if (process.argv[1] === main && process.env.DS_CONFIG_OBSERVATIONS) {
	const { chromium } = createRequire(main)("playwright-core");
	const log = process.env.DS_CONFIG_OBSERVATIONS;
	const launch = chromium.launch.bind(chromium);
	chromium.launch = async options => {
		const browser = await launch(options);
		const newContext = browser.newContext.bind(browser);
		if (process.env.DS_CONFIG_FAIL_APPLICATION) {
			browser.newContext = async options => {
				const context = await newContext(options);
				await context.route("**/noname/game/index.js", async route => {
					const response = await route.fetch();
					const original = await response.text();
					const body = original.replace("if (configx) {", 'if (configx) { configx.choice_num = "5";');
					if (body === original) throw Error("找不到注入错误的构建位置");
					await route.fulfill({ response, body });
				});
				return context;
			};
		}
		const write = process.stdout.write.bind(process.stdout);
		process.stdout.write = (chunk, ...args) => {
			const match = String(chunk).match(/^DS_EVENT (.+)\n?$/);
			if (match) {
				const event = JSON.parse(match[1]);
				if (event.type === "waiting" && event.joined === 0) {
					const page = browser.contexts().at(-1)?.pages()[0];
					if (page) void observe(page, log, event).catch(error =>
						appendFileSync(log, JSON.stringify({ kind: "error", roomId: event.roomId, message: error.message }) + "\n"));
				}
			}
			return write(chunk, ...args);
		};
		return browser;
	};
}

async function observe(page, log, { roomId, generation }) {
	const record = (kind, data) => appendFileSync(log, JSON.stringify({ kind, roomId, generation, ...data }) + "\n");
	await page.exposeFunction("recordConfigEvidence", record);
	const client = await page.evaluate(installObservation);
	record("armed", client);

	// Put an actual match into an endgame using engine reveal and death events.
	// Room exit and the winner/settlement callbacks remain on their regular paths.
	const timer = setInterval(() => {
		let action;
		try {
			action = readFileSync(log + ".end", "utf8");
		} catch (error) {
			if (error.code !== "ENOENT") record("error", { message: error.message });
		}
		const [target, reason] = action?.split("\n") ?? [];
		if (target !== roomId) return;
		clearInterval(timer);
		void page.evaluate(async reason => {
			const { game, _status } = await import("/noname.js");
			const humans = game.players.filter(player => !!player.ws);
			const normal = reason === "normal";
			const survivor = humans[0];
			const victims = normal ? game.players.filter(player => player !== survivor) : humans;
			const event = game.createEvent("dsTestDeaths", false);
			event.setContent(async () => {
				if (normal && survivor.isAlive()) await survivor.showCharacter(2, false);
				for (const player of victims) {
					if (_status.over) break;
					if (player.isAlive()) await player.die();
				}
			});
		}, reason).catch(error => record("error", { message: error.message }));
	}, 100);
	timer.unref();
	page.once("close", () => clearInterval(timer));
}

async function installObservation() {
	const { lib, game, get, ui, _status } = await import("/noname.js");
	const { guozhanPackMembership, guozhanCharacterFactions } = await import("/mode/guozhan/src/pool.js");
	const { buildGuozhanHanjinDeck, isHanjinDeck } = await import("/mode/guozhan/src/info/hanjinPile.js");
	lib.config.game_speed = "vvfast";
	const report = (kind, data) => void globalThis.recordConfigEvidence(kind, data);
	const draft = game.getCharacterChoice;
	game.getCharacterChoice = function (list, count, seats) {
		const available = list.length;
		const choice = draft.call(this, list, count, seats);
		report("choice", { count, seats, available, candidates: [...choice], pairs: get.guozhanLegalPairs(choice).length });
		return choice;
	};
	const map = game.randomMapOL;
	game.randomMapOL = function (...args) {
		const names = get.guozhanEnabledCharacters();
		const round = lib.configOL.guozhanRound;
		const membership = guozhanPackMembership(lib.characterSort.mode_guozhan);
		const describe = id => ({ id, pack: membership[id], factions: guozhanCharacterFactions(lib.character[id]) });
		report("roster", { names: names.map(describe), prepared: get.guozhanPrepareChoicePool(names),
			withJun: get.guozhanEnabledCharacters({ includeJun: true }).filter(id => id.startsWith("gz_jun_")),
			active: round.active, excluded: round.banned, wild: round.wild, separatism: !!_status.separatism,
			mountCombined: get.is.mountCombined() });
		return map.apply(this, args);
	};
	const cards = ui.create.cards;
	ui.create.cards = function (...args) {
		const mode = _status.mode;
		const pool = get.guozhanPoolSettings();
		const source = isHanjinDeck(mode)
			? buildGuozhanHanjinDeck(mode, _status.guozhanActiveFactions, pool.wild, pool)
			: ({ normal: lib.guozhanPile, old: lib.guozhanPile_old, yingbian: lib.guozhanPile_yingbian })[mode]
				.filter(card => pool.jilinqianyi || card[2] !== "jilinqianyi");
		const expected = source.filter(card => lib.card[card[2]] && (card._replaced || !lib.configOL.bannedcards.includes(card[2])));
		const result = cards.apply(this, args);
		const actual = [...ui.cardPile.children].map(card => [card.suit, card.number, card.name]);
		const signature = values => values.map(card => JSON.stringify(card.slice(0, 3))).sort();
		report("pile", { mode, size: actual.length, names: [...new Set(actual.map(card => card[2]))].sort(),
			exact: JSON.stringify(signature(actual)) === JSON.stringify(signature(expected)),
			yingbian: lib.card.list.some(card => card[4]?.some(tag => tag.startsWith("yingbian_"))),
			lianheng: lib.card.list.some(card => card[4]?.includes("lianheng")),
			slots: lib.card.list.filter(card => card._replaced).length,
		});
		return result;
	};
	return { settings: Object.fromEntries(Object.entries(lib.configOL).filter(([key]) =>
		!["mode", "version", "number", "gameStarted", "observeReady", "guozhanRound"].includes(key))),
		players: game.connectPlayers.length, turns: game.phaseNumber || 0,
		hasRound: !!(lib.configOL.guozhanRound || _status.guozhanActiveFactions || _status.guozhanYexinjiaPool) };
}
