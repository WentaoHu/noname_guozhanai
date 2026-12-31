import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
import { atLeastOne, memory, posterior, predict } from "../../apps/core/mode/guozhan/src/ai/knowledge/model.js";
import { normal } from "../../apps/core/mode/guozhan/src/info/pile.js";
import { buildHanjinPile, buildHanjinShibeiPile } from "../../apps/core/mode/guozhan/src/info/hanjinPile.js";

const stub = "data:text/javascript," + encodeURIComponent("export const get={},game={},lib={filter:{all:()=>true}},ui={},_status={},ai={}");
const hooks = registerHooks({ resolve: (key, ctx, next) => key === "noname" ? { url: stub, shortCircuit: true } : next(key, ctx) });
const { game, lib, get, ui, _status } = await import(stub);
const { startKnowledge, responseView, observation, response, doublePressure } = await import("../../apps/core/mode/guozhan/src/ai/knowledge/index.js");
const { default: standard } = await import("../../apps/core/character/standard/skill.js");
const { default: xia } = await import("../../apps/core/mode/guozhan/src/skill/character/buchenXia.js");
let duelResult;
game.import = (type, factory) => { duelResult = factory().card.juedou.ai.result; };
await import("../../apps/core/card/standard.js");
hooks.deregister();
const card = (name, suit = "heart") => ({ name, suit, isPublic: false, viewers: new Set() });
const factions = ["wei", "shu", "wu", "qun", "han"];
const decks = [normal.filter(c => c[2] !== "jilinqianyi"), buildHanjinShibeiPile(factions), buildHanjinPile([...factions, "jin"])];
function setup(list = decks[0]) {
	game.shuffleNumber = 0;
	game.phaseNumber = 0;
	lib.card = Object.fromEntries(list.map(c => [c[2], {}]));
	lib.config = { bannedcards: [] };
	lib.color = { red: ["heart", "diamond"] };
	lib.filter = { cardEnabled: () => true, cardRespondable: () => true };
	ui.discardPile = { childNodes: [] };
	Object.defineProperty(ui, "cardPile", { configurable: true, get() { throw Error("pile read"); } });
	game.getGlobalHistory = () => { throw Error("history scan"); };
	get.name = c => c.name;
	get.character = id => ({ skills: [id] });
	game.players = ["a", "b", "c"].map(playerid => ({
		playerid, hp: 3, hand: [], equip: [], judge: [], name1: "plain", name2: "plain",
		isUnseen() { return false; },
		getKnownCards(viewer) { return this.hand.filter(c => c.isPublic || c.viewers.has(viewer)); },
		countCards(zone, key) { assert.equal(key, undefined, "filtered hand count"); assert.equal(zone, "h"); return this.hand.length; },
		getCards(zone) {
			if (zone === "h") { assert.equal(this.playerid, game.observer, "read a hidden hand"); return this.hand; }
			return zone === "e" ? this.equip : this.judge;
		},
		getEquip(key) { return this.equip.find(c => c.name === key); },
		hasSkill(key) { return this.name1 === key; },
		canSaveCard() { return true; },
	}));
	startKnowledge(list);
	return game.players;
}
function read(a, b, key = "shan", options) {
	game.observer = a.playerid;
	return responseView(a).estimate(b, key, options);
}

test("AI-09 hypergeometric boundaries, missing samples and weak evidence", () => {
	assert.equal(atLeastOne(10, 2, 2).toFixed(5), (17 / 45).toFixed(5));
	assert.equal(atLeastOne(0, 0, 0), 0);
	assert.equal(atLeastOne(10, 2, 9), 1);
	assert.equal(atLeastOne(1, 0, 2), null);
	assert.equal(posterior(1, 2), 1);
	const t = {}, m = memory();
	m.observe(t, "shan", { blocked: true });
	assert.equal(m.read(t, "shan"), 0);
	for (const voluntary of [true, false]) m.observe(t, "shan", { voluntary });
	assert.equal(m.read(t, "shan"), 1.25);
	assert.ok(posterior(0.4, 2) > 0 && posterior(0.4, 2) < posterior(0.4, 1.25));
	m.clear(t);
	assert.equal(m.read(t, "shan"), 0);
	const missing = predict({ n: 0, h: 1, held: 0, ready: 0, physical: 0, usable: 0, misses: 0, substitute: 0 });
	assert.ok(missing.unknown && missing.pPlay === null);
});

test("AI-09 observers, private transfer, concealed swap and unseen general traps", () => {
	const [a,b,c] = setup();
	const dodge = card("shan");
	b.hand = [dodge, card("tao")];
	b.isUnseen = () => true;
	Object.defineProperty(b, "name1", { get() { throw Error("hidden general"); } });
	const base = read(c,b);
	dodge.viewers.add(a);
	assert.equal(read(a,b).pHeld, 1);
	assert.deepEqual(read(c,b), base);
	b.hand = [card("sha"), card("sha")];
	assert.deepEqual(read(a,b), base);
	c.hand = [dodge];
	assert.equal(read(a,c).pLegal, 1);
	assert.ok(read(b,c).pLegal < 1);
	dodge.isPublic = true;
	assert.equal(read(b,c).pLegal, 1);
	assert.equal(read(c,c).pLegal, 1);
	assert.equal(read(a,c,"shan",{blocked:true}).pLegal, 0);
	assert.ok(Object.isFrozen(read(a,c).evidence));
});

test("AI-09 deck construction, consumed cards, public zones and duplicate handles", () => {
	for (const list of decks) {
		const [a,b,c] = setup(list);
		b.hand = [card("sha"),card("sha")];
		const dodge = card("shan","diamond");
		c.judge = [dodge];
		ui.discardPile.childNodes = [dodge, card("sha","club")];
		a.hand = [card("tao")];
		for (const key of ["shan","sha","tao","wuxie"]) {
			const r = read(a,b,key);
			const k = list.filter(row => row[2] === key).length - Number(key !== "wuxie");
			assert.equal(r.evidence.n, list.length - 3);
			assert.equal(r.pHeld, atLeastOne(list.length - 3,k,2));
			startKnowledge(list.slice().reverse());
			assert.deepEqual(read(a,b,key),r);
		}
	}
});

test("AI-09 conversions, overlap, armor, disabled response and selling HP", () => {
	const [a,b] = setup();
	assert.equal(read(a,b).pLegal, 0);
	b.equip = [card("bagua","spade")];
	assert.ok(read(a,b).pLegal > 0 && !read(a,b).pHeld);
	assert.equal(read(a,b,"shan",{ignoreArmor:true}).pLegal,0);
	b.equip = [];
	b.hand = [card("sha","club")];
	b.hand[0].isPublic = true;
	b.name1 = "gz_longdan";
	assert.equal(read(a,b).pHeld,0);
	assert.equal(read(a,b).pLegal,1);
	b.name1 = "gz_kanpo";
	assert.equal(read(a,b,"wuxie").pLegal,1);
	b.name1 = "gz_qun_jishi";
	b.hand = [Object.assign(card("tao"),{isPublic:true})];
	assert.equal(read(a,b,"tao",{dying:a}).expected,1);
	b.name1 = "gz_yiji";
	b.hand = [Object.assign(card("shan"),{isPublic:true})];
	assert.ok(read(a,b).pPlay < read(a,b).pLegal);
	lib.filter.cardEnabled = () => false;
	assert.equal(read(a,b).pLegal,0);
	assert.equal(read(a,b).pHeld,1);
});

test("AI-09 public miss, no evidence on direct hit, reset after gain, loss, death, shuffle, next game", async () => {
	const [a,b] = setup();
	b.hand = [card("sha")];
	const initial = read(a,b);
	assert.equal(observation.filter({name:"sha",directHit:true}),false);
	for (const name of ["gain","lose","die","shuffle","start"]) {
		await observation.content({}, {name:"sha"}, b);
		const once = read(a,b);
		await observation.content({}, {name:"sha"}, b);
		assert.ok(initial.pHeld > once.pHeld && once.pHeld > read(a,b).pHeld && read(a,b).pHeld > 0);
		assert.equal(read(a,b,"sha").evidence.misses,0);
		if (name === "shuffle") game.shuffleNumber++;
		else if (name === "start") startKnowledge(decks[0]);
		else await observation.content({}, {name}, b);
		assert.deepEqual(read(a,b),initial);
	}
});

test("AI-09 diagnostic callback on adapter failure, next call recovers", () => {
	const [a,b] = setup();
	let failures = 0;
	get.guozhanResponseError = () => failures++;
	game.observer = "b";
	assert.equal(response(a,b,"shan"),null);
	assert.equal(failures,1);
	game.observer = "a";
	assert.equal(response(a,b,"shan").pHeld,0);
});

test("AI-09 SR-001 观微只根据潘濬合法得知的队友牌选择阶段", async () => {
	const [a,b] = setup();
	get.suit = c => c.suit;
	a.chooseControl = () => ({
		set(key, value) { this[key] = value; return this; },
		forResult() { return this.ai(); },
	});
	b.canUse = () => true;
	const phases = async suit => {
		const parent = { num: 0, phaseList: ["phaseUse"] };
		const trigger = { player: b, getParent: () => parent };
		b.getHistory = (key, filter) => [1,2].map(() => ({
			getParent: () => trigger, card: { suit: "heart" },
		})).filter(filter);
		await xia.gz_bc_guanwei.content({ cards: [{ suit }] }, trigger, a);
		return parent.phaseList.slice(1).map(phase => phase.split("|")[0]);
	};
	b.hand = [card("shan"), card("shan"), card("shan")];
	assert.deepEqual(await phases("club"), ["phaseDraw"]);
	b.hand[0] = card("wuzhong");
	assert.deepEqual(await phases("club"), ["phaseDraw"]);
	b.hand[0].viewers.add(a);
	assert.deepEqual(await phases("club"), ["phaseUse"]);
	assert.deepEqual(await phases("heart"), ["phaseDraw", "phaseUse"]);
});

for (const [id, skill, attack, answer] of [
	["SR-002", standard.wushuang1, "sha", "shan"],
	["SR-003", standard.wushuang2, "juedou", "sha"],
]) test("AI-09 " + id + " 无双 " + attack + " 不读取对方暗牌或第三方私有信息", () => {
	const [a,b,c] = setup();
	get.mode = () => "guozhan";
	get.guozhanDoublePressure = doublePressure;
	get.guozhanResponseError = error => { throw error; };
	const tag = () => skill.ai.skillTagFilter(a, "directHit_ai", { card: { name: attack }, target: b });
	game.observer = "a";
	b.hand = [card(answer), card("tao")];
	b.hand[0].isPublic = true;
	assert.equal(tag(), undefined);
	b.hand[1] = card(answer);
	assert.equal(tag(), undefined);
	b.hand[1].viewers.add(a);
	assert.equal(tag(), false);
	_status.event = { player: c };
	game.observer = "c";
	assert.equal(tag(), undefined);
	a.hand = [card("sha"), card("sha")];
	assert.equal(tag(), undefined);
	delete _status.event;
});

test("AI-09 公开打出与暗换牌的留牌证据", async () => {
	const [a,b] = setup();
	b.hand = [card("shan")];
	game.phaseNumber = 4;
	await observation.content({}, { name: "lose", visible: true }, b);
	assert.equal(read(a,b).evidence.quietTurns, 4);
	await observation.content({}, { name: "lose", visible: false }, b);
	assert.equal(read(a,b).evidence.quietTurns, 0);
	game.phaseNumber++;
	await observation.content({}, { name: "gain" }, b);
	assert.equal(read(a,b).evidence.quietTurns, 0);
});

test("AI-09 决斗无懈窗口按响应者的视角估计双方杀，暗牌替换不改变评分", () => {
	const [source, target, helper] = setup();
	const duel = card("juedou");
	get.mode = () => "guozhan";
	get.attitude = (a,b) => a === b ? 5 : -5;
	get.damageEffect = () => -1;
	source.hasSkillTag = () => false;
	source.hand = [card("shan")];
	target.hand = Array.from({ length: 4 }, () => card("shan"));
	for (const seat of [source, target]) {
		seat.mayHaveSha = (viewer, type, ignore, format) => {
			assert.equal(viewer, _status.event.player);
			assert.equal(type, "respond");
			assert.equal(format, "count");
			return responseView(viewer).estimate(seat, "sha", { type, ignore }).expected;
		};
	}
	function score(viewer) {
		_status.event = { name: "chooseToUse", player: viewer };
		game.observer = viewer.playerid;
		return [duelResult.player(source, target, duel), duelResult.target(source, target, duel)];
	}
	try {
		// 自己四张闪，不能用别人对四张暗手的期望代替自己的零杀。
		assert.deepEqual(score(target), [0, -1.5]);
		const before = score(helper);
		source.hand[0] = card("sha");
		target.hand[0] = card("sha");
		assert.deepEqual(score(helper), before);
		target.hand[0].viewers.add(helper);
		assert.notDeepEqual(score(helper), before);
	} finally {
		delete _status.event;
	}
});

test("AI-09 决斗主动估值排除已选杀，其他模式保留出牌者视角", () => {
	const [source, target] = setup();
	const material = card("sha"), selected = card("sha"), spare = card("sha");
	const duel = { name: "juedou", cards: [material] };
	ui.selected = { cards: [selected] };
	source.hasSkillTag = () => false;
	source.getCards = (zone, filter) => {
		assert.equal(zone, "h");
		return [material, selected, spare].filter(filter);
	};
	get.damageEffect = () => -1;
	get.attitude = () => -5;
	target.mayHaveSha = viewer => {
		assert.equal(viewer, source);
		return 0;
	};
	source.mayHaveSha = (viewer, type, ignore) => {
		assert.equal(viewer, source);
		assert.deepEqual(ignore, [material, selected]);
		return 1;
	};
	try {
		for (const mode of ["guozhan", "identity"]) {
			get.mode = () => mode;
			_status.event = { player: mode === "guozhan" ? source : target };
			assert.equal(duelResult.target(source, target, duel), -1.5);
		}
	} finally {
		delete _status.event;
		delete ui.selected;
	}
});
