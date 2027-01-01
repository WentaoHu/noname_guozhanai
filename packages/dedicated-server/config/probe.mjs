/* global localStorage */
import { configError } from "./settings.mjs";

// This context never joins a lobby. switchMode loads the same patches and runs
// startBefore as a real host. Suspending waitForPlayer keeps it off the network.
export async function openConfigProbe({ browser, origin }) {
	const context = await browser.newContext({ serviceWorkers: "block" });
	try {
		await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
		const page = await context.newPage();
		await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
		page.on("dialog", dialog => void dialog.dismiss().catch(() => {}));
		await page.goto(origin, { waitUntil: "domcontentloaded" });
		const splash = page.locator('#splash > div[link="connect"]');
		await splash.waitFor({ timeout: 45000 });
		await page.evaluate(async () => {
			const { lib } = await import("/noname.js");
			lib.config.connect_mode = "guozhan";
		});
		await splash.click();
		await page.getByLabel("大厅地址", { exact: true }).waitFor({ timeout: 45000 });
		await page.evaluate(async () => {
			const { game, _status } = await import("/noname.js");
			game.waitForPlayer = () => {
				_status.dsPreflightReady = true;
				return new Promise(() => {});
			};
			_status.connectMode = true;
			game.switchMode("guozhan");
		});
		const ready = await page.evaluateHandle(async () => (await import("/noname.js"))._status);
		await page.waitForFunction(status => status.dsPreflightReady, ready, { timeout: 45000 });
		await ready.dispose();
		const engine = await page.evaluateHandle(inspectEngine);
		return {
			projection: await engine.evaluate(state => state.projection),
			preflight: settings => engine.evaluate((state, settings) => state.preflight(settings), settings),
			close: () => context.close(),
		};
	} catch (cause) {
		await context.close();
		throw configError("APPLY_FAILED", "projection", "无法读取同版本联机定义，请运行 pnpm test:guozhan:prepare", { cause });
	}
}

// Serialized into the clean probe page by Playwright.
async function inspectEngine() {
	const { lib, get, _status } = await import("/noname.js");
	const { registerOnlineRound, guozhanRoundFactions } = await import("/mode/guozhan/src/main.js");
	const { canEnableJin, guozhanFactions, guozhanExpansionSwitches, guozhanCategories, guozhanPackEnabled } =
		await import("/mode/guozhan/src/pool.js");
	const { hanjinLordEquipment, isHanjinDeck } = await import("/mode/guozhan/src/info/hanjinPile.js");

	const ol = lib.configOL;
	const fields = {};
	const defaults = {};
	const aliases = {};
	const catalogs = {
		characterPack: [...lib.connectCharacterPack], cardPack: [...lib.connectCardPack],
		equipmentIds: Object.keys(hanjinLordEquipment),
		cardIds: Object.keys(lib.card).filter(id => lib.card[id]?.type && !lib.card[id].vanish).sort(),
	};
	catalogs.trickIds = catalogs.cardIds.filter(id => lib.card[id].type === "trick");
	const rebuild = new Set(["shenInGuozhan", "mount_combine", "characterPack", "cardPack", "banned", "bannedcards"]);
	const readOnly = {
		player_number: "独立主机固定八席",
		junzhu: "君主开关使用 guozhanPool.jun",
		jinEx: "现役晋将没有旧版切换",
		observe_handcard: "独立主机不开放旁观手牌",
	};
	for (const [key, definition] of Object.entries(lib.mode.guozhan.connect)) {
		if (!key.startsWith("connect_")) continue;
		const path = key.slice("connect_".length);
		const writable = !Object.hasOwn(readOnly, path);
		const values = definition.item && Object.keys(definition.item);
		fields[path] = {
			label: definition.name, type: typeof (ol[path] ?? definition.init), ...(values && { values }),
			writable, apply: writable ? (rebuild.has(path) ? "rebuild" : "waiting") : "disabled",
			...(!writable && { reason: readOnly[path] }),
		};
		if (writable) defaults[path] = path === "observe" ? true : ol[path];
	}
	const lists = { characterPack: "characterPack", cardPack: "cardPack", banned: "characterIds", bannedcards: "cardIds", zhinang_tricks: "trickIds" };
	for (const [path, catalog] of Object.entries(lists)) {
		fields[path] = { label: path, type: "string[]", catalog, writable: true, apply: rebuild.has(path) ? "rebuild" : "waiting" };
		defaults[path] = [...ol[path]];
	}

	const pool = defaults.guozhanPool = { factions: {}, packs: {}, hanjinLordDisabled: {} };
	const addPool = (target, prefix, id, label, value) => {
		fields["guozhanPool." + prefix + id] = { label, type: "boolean", writable: true, apply: "waiting" };
		if (value !== undefined) target[id] = value;
	};
	for (const id of guozhanFactions) addPool(pool.factions, "factions.", id, get.translation(id), ol.guozhanPool.factions?.[id] ?? id !== "jin");
	for (const [label, id] of guozhanExpansionSwitches) {
		addPool(pool.packs, "packs.", id, label, guozhanPackEnabled(ol.guozhanPool, id));
		const short = id.slice("guozhan_".length);
		aliases[id] = aliases[short] = [id];
		if (short.startsWith("bingqing_")) aliases[short.replace("bingqing_", "bq_")] = [id];
	}
	const groupLabels = { buchen: "不臣", bingqing: "矢弩发", zhenshibianquan: "阵势变权" };
	for (const [name, label] of Object.entries(groupLabels)) {
		aliases[name] = guozhanCategories.find(category => category.label === label).packs;
	}
	aliases.all = Object.keys(pool.packs);
	for (const [id, label, fallback] of [
		["jun", "君主", false], ["wild", "野心家", false], ["commanders", "统领", true],
		["jilinqianyi", "戢鳞潜翼", false], ["hanjinAdaptation", "汉晋应变", true],
	]) addPool(pool, "", id, label, ol.guozhanPool[id] ?? fallback);
	for (const [id, equipment] of Object.entries(hanjinLordEquipment)) {
		addPool(pool.hanjinLordDisabled, "hanjinLordDisabled.", id, equipment.label, ol.guozhanPool.hanjinLordDisabled?.[id]);
	}

	// Restore the clean mode registry after each preflight, including the
	// Yingbian overlay and any group changes made by the normal setup function.
	const basePack = { ...lib.characterPack.mode_guozhan };
	const baseCharacters = Object.fromEntries(Object.entries(lib.character).map(([id, info]) => [id, [info, info.group]]));
	function withRoundConfig(config, inspect) {
		const previous = lib.configOL;
		const oldStatus = { mode: _status.mode, separatism: _status.separatism };
		lib.configOL = { ...config, mode: "guozhan", number: 8 };
		_status.separatism = config.separatism;
		try {
			registerOnlineRound(config.guozhan_mode, config.separatism);
			return inspect();
		} finally {
			lib.configOL = previous;
			Object.assign(_status, oldStatus);
			delete _status.guozhanYexinjiaPool;
			lib.characterPack.mode_guozhan = { ...basePack };
			for (const id of Object.keys(lib.character)) {
				if (!Object.hasOwn(baseCharacters, id)) delete lib.character[id];
			}
			for (const [id, [info, group]] of Object.entries(baseCharacters)) {
				lib.character[id] = info;
				info.group = group;
			}
		}
	}
	const all = globalThis.structuredClone(defaults);
	all.characterPack = catalogs.characterPack;
	all.guozhanPool.packs = Object.fromEntries(aliases.all.map(id => [id, true]));
	Object.assign(all.guozhanPool, { wild: true, jun: true });
	all.guozhanPool.factions.jin = true;
	const allCharacters = () => get.guozhanEnabledCharacters({ includeJun: true, ignoreAI: true });
	catalogs.characterIds = [...new Set(["hanjin", "yingbian"].flatMap(mode =>
		withRoundConfig({ ...all, guozhan_mode: mode }, allCharacters)))].sort();

	function preflight(settings) {
		const effective = globalThis.structuredClone(settings);
		const restrictions = {};
		const mode = settings.guozhan_mode;
		const pool = effective.guozhanPool;
		if (!canEnableJin(pool, mode)) {
			pool.factions.jin = false;
			restrictions["guozhanPool.factions.jin"] = "晋须使用汉晋牌堆并开启应变";
		}
		if (mode !== "hanjin") {
			pool.hanjinAdaptation = false;
			restrictions["guozhanPool.hanjinAdaptation"] = "仅汉晋应变牌堆可切换此设置";
		}
		if (isHanjinDeck(mode)) {
			effective.bannedcards = [];
			restrictions.bannedcards = "汉晋固定牌堆不使用通用禁卡";
		} else {
			pool.hanjinLordDisabled = {};
			for (const id of catalogs.equipmentIds) {
				restrictions["guozhanPool.hanjinLordDisabled." + id] = "仅汉晋固定牌堆使用君主装备开关";
			}
		}
		if (mode !== "normal" && mode !== "yingbian") {
			pool.jilinqianyi = false;
			restrictions["guozhanPool.jilinqianyi"] = "当前牌堆没有戢鳞潜翼";
		}
		restrictions.cardPack = "房间初始化使用此列表，国战实际发牌使用所选固定牌堆";
		const canDeal = withRoundConfig(effective, () => {
			const eligible = get.guozhanEnabledCharacters();
			// The regular setup draws up to two wild generals. Check each possible
			// sample when the pool needs them to make eight pairs.
			_status.guozhanYexinjiaPool = [];
			const canDealWith = wild => {
				_status.guozhanYexinjiaPool = wild;
				const names = get.guozhanPrepareChoicePool(eligible);
				return guozhanRoundFactions(names, 8).candidates.length > 0;
			};
			if (canDealWith([])) return true;
			const wild = eligible.filter(id => lib.character[id].group === "ye");
			if (wild.length < 2) return wild.length > 0 && canDealWith(wild);
			return wild.every((id, i) => wild.slice(i + 1).every(other => canDealWith([id, other])));
		});
		if (!canDeal) return { ok: false, error: {
			code: "NO_PAIRS", path: "guozhanPool",
			message: "当前八席无法各分配一对合法武将，请增开启用的分包或势力，或减少禁将",
		} };
		return { ok: true, value: { effective, restrictions } };
	}
	return { projection: { fields, catalogs, defaults, aliases }, preflight };
}
