import { runScenario } from "../harness/team-cases.mjs";

const sha = "sha:spade:7", shan = "shan:diamond:8", tao = "tao:heart:4", wine = "jiu:club:9";
const unit = (identity, main, vice, hp, extra) => ({
	identity, main: "gz_" + main, vice: "gz_" + vice, shown: 1, hp, ...extra,
});
const actor = unit("shu", "zhangfei", "guanyu", 3, { hand: [sha] });
const victim = unit("wei", "zhangliao", "xuzhu", 1);
const ally = unit("shu", "liubei", "weiyan", 3);
const wu = unit("wu", "sunquan", "lvmeng", 3);
const enemy = unit("wei", "caopi", "dianwei", 3);
const third = unit("qun", "re_yuanshao", "yanwen", 1);
const weapon = ["qinglong:spade:5"];
const deck = ["sha:club:6", "shan:diamond:7", "shan:heart:8", "shan:diamond:9", "shan:heart:10"];
export const scenarios = [];

function add(kind, name, players, options = {}) {
	const id = scenarios.length + 1;
	scenarios.push({
		name: "AI-07 M" + id + " " + name, players, bots: "all", decisions: [], seed: 521,
		inpile: true, commanders: false, deck, hanjin: kind === "jin",
		action: { type: "strategyMatrix", player: 1, probeIndex: { kind, ...options } },
		expect: { main: players[0].main },
	});
}

// 14 directed windows. Swap the leader, not the physical seats. Require actual
// placement of the delay, independently graded by the AI-02C evaluator.
for (const [hp, cards] of [[2, 7], [3, 7], [4, 7], [2, 5], [4, 5], [2, 3], [4, 3]]) {
	for (const key of ["balance", "reversal"]) {
		const test = runScenario({ mode: "1v1v1", key, group: 1, leg: 0, seed: 521, strategy: "baseline" });
		const strong = key === "balance" ? 1 : 2;
		test.players[0].hp = hp;
		test.players[strong].hand = test.players[strong].hand.slice(0, cards);
		scenarios.push({ ...test, expectedHit: true, name: (hp === 4 && cards === 3 ? "AI-07-core M" : "AI-07 M") + (scenarios.length + 1) +
			" 乐压" + (strong === 1 ? "魏" : "吴") + " 主动方" + hp + "血 强方" + cards + "牌" });
	}
}

// 12 real phaseUse cases. A public one-HP enemy competes with another live
// enemy. Both seats can be targeted. The second player must survive.
for (const [name, rival] of [
	["遗计", unit("wei", "guojia", "caoren", 3)], ["放逐", enemy],
	["奸雄", unit("wei", "caocao", "dianwei", 4)], ["刚烈", unit("wei", "xiahoudun", "dianwei", 4)],
	["多牌", { ...enemy, hand: ["sha:club:3", "sha:club:4", "sha:club:5"] }],
	["连弩", { ...enemy, equip: ["zhuge:diamond:1"] }],
]) {
	for (const front of [true, false]) {
		const seats = front ? [victim, rival] : [rival, victim];
		add("kill", name + "与空手张辽 先杀" + (front ? "前座" : "后座"), [actor, ...seats], { front });
	}
}

// 12 public defenses and counterexamples. Only the target's revealed resources
// or the attack changes. Probe the real estimator before a card is committed.
for (const [name, target, flag, options] of [
	["明闪挡杀", { ...victim, hand: [shan] }, "defense"],
	["直伤绕过明闪", { ...victim, hand: [shan] }, "certain", { direct: true }],
	["明酒自救", { ...victim, hand: [wine] }, "defense"],
	["明桃自救", { ...victim, hand: [tao] }, "defense"],
	["八卦阵判定", { ...victim, equip: ["bagua:club:2"] }, "defense"],
	["藤甲防普通杀", { ...victim, equip: ["tengjia:club:2"] }, "defense"],
	["涅槃未消耗", unit("shu", "pangtong", "weiyan", 1), "defense"],
	["不屈", unit("wu", "zhoutai", "sunjian", 1), "defense"],
	["天香可转移", unit("wu", "xiaoqiao", "sunjian", 1, { hand: ["sha:heart:10"] }), "uncertain"],
	["龙胆可转闪", unit("shu", "zhaoyun", "weiyan", 1, { hand: ["sha:club:3"] }), "uncertain"],
	["一血攻刚烈", unit("wei", "xiahoudun", "dianwei", 1), "fatalCounter", { hp: 1 }],
	["两血攻刚烈", unit("wei", "xiahoudun", "dianwei", 1), "uncertain", { hp: 2 }],
]) {
	const source = target.identity === "shu" ? { ...wu, hand: [sha] } : { ...actor, hp: options?.hp ?? 3 };
	add("defense", name, [source, target], { flag, ...options });
}

// 12 support checks. Fourth seat is two seats from the victim.
for (const [label, setup, expected] of [
	["无武器", "short", 0], ["长武器", "long", 1], ["杀未公开", "private", 0],
	["只有明闪", "dodge", 0], ["翻面", "turned", 0], ["乐不思蜀", "delay", 0],
	["跳过出牌", "skip", 0], ["手中两杀只计一人", "two", 1],
	["明牌已弃", "discard", 0], ["武器失去", "lose", 0],
	["非队友有杀", "other", 0], ["攻击者本人不能支援自己", "source", 0],
]) {
	const support = { ...(setup === "other" ? third : ally), hand: setup === "dodge" ? [shan] :
		setup === "two" ? ["sha:club:3", "sha:club:4"] : ["sha:club:3"],
		equip: setup === "short" ? [] : weapon, judge: setup === "delay" ? ["lebu:heart:6"] : [] };
	add("support", "追击 " + label, [actor, { ...victim, hp: 3 }, wu, support], { setup, expected });
}

// 12 paired private/public observations. Replace unknown card identities under
// the same visible counts, then disclose the actual cards and check the response.
for (const [label, card, seat, defense] of [
	["目标闪", shan, 1, true], ["目标桃", tao, 1, true], ["目标酒", wine, 1, true],
	["同阵营救援桃", tao, 2, true], ["旁人酒不可救", wine, 2, false], ["无响应杀", "sha:club:3", 1, false],
]) {
	for (const reveal of [false, true]) {
		const players = [actor, victim, enemy];
		players[seat] = { ...players[seat], hand: [card] };
		add("fog", (reveal ? "明示" : "未知") + label, players, { seat, reveal, defense });
	}
}

// 8 reward, announcement and endgame boundaries.
for (const [label, setup] of [
	["两席终局", "last"], ["余席同边", "friends"], ["另一敌存活", "another"],
	["暗座未定", "hidden"], ["暗置主将不预支", "unshown"], ["受伤后仍有护甲", "armor"],
	["连环不承诺必杀", "chain"], ["已非当前回合不预支追击", "offturn"],
]) {
	const others = setup === "friends" ? [ally] : setup === "another" ? [enemy] :
		setup === "hidden" ? [{ ...wu, hidden: ["main", "vice"], identity: "unknown", shown: 0 }] : [];
	const source = setup === "unshown" ? { ...actor, hidden: ["main", "vice"], identity: "unknown", shown: 0 } :
		setup === "offturn" ? { ...actor, hp: 1 } : actor;
	add("end", label, [source, victim, ...others], { setup });
}

// 8 registered Jin and dual-faction pairings. Actual public identity, not
// the first printed group, determines pressure and allegiance.
for (const [name, main, vice, group, pack] of [
	["陶璜配晋", "bc_taohuang", "hanjin_jin_yanghu", "jin", "xia"],
	["陶璜配吴", "bc_taohuang", "sunquan", "wu", "xia"],
	["周处配晋", "bc_zhouchu", "hanjin_jin_simashi", "jin", "zhong"],
	["周处配吴", "bc_zhouchu", "lvmeng", "wu", "zhong"],
	["谯周配晋", "bc_qiaozhou", "hanjin_jin_simayi", "jin", "shang"],
	["谯周配蜀", "bc_qiaozhou", "liubei", "shu", "shang"],
	["晋标准司马师", "hanjin_jin_simashi", "hanjin_jin_yanghu", "jin"],
	["晋标准羊祜", "hanjin_jin_yanghu", "hanjin_jin_simashi", "jin"],
]) {
	const viewer = pack ? actor : unit("jin", "hanjin_jin_jiachong", "hanjin_jin_simazhao", 3, { hand: [sha] });
	add("jin", name, [viewer, unit(group, main, vice, 3), victim], { group, pack });
}

for (const [setup, label] of [
	["zero", "零分不加成"], ["veto", "负分不加成"], ["self", "跳过自己"],
	["ally", "不集火友方"], ["nested", "嵌套回调只执行一次"], ["invalid", "非有限威胁回退"],
]) add("guard", label, [actor, victim, ally], { setup });

export async function assertMatrix({ kind, setup, front, flag, direct, hp, expected, seat, reveal, defense, group, pack }) {
	const { game, get, lib, _status } = await import("noname");
	const [a, b, c, d] = game.players;
	const check = (ok, name, value) => {
		if (!ok) throw Error(window.scenario.name + " " + name + " " + JSON.stringify(value));
	};
	for (const p of game.players) check(p.hp > 0 && p.hp <= p.maxHp, "体力", [p.name1, p.hp, p.maxHp]);
	const card = a.getCards("h")[0];
	const plan = (x = b, options = {}) => get.guozhanFocus(a, x, { card, ...options });
	const show = p => p.addShownCards(p.getCards("h"), "visible_ai07");
	if (kind === "kill") {
		const target = front ? b : c, other = front ? c : b;
		if (other.countCards("h")) await show(other);
		check([target, other].every(p => a.canUse(card, p)), "候选不可达");
		// Stop only after the first attack, the death and its rewards resolve.
		// A second attack can end the game before phaseUse returns.
		lib.skill.ai07_first_attack = {
			trigger: { player: "useCardAfter" }, forced: true, silent: true, popup: false, lastDo: true,
			filter: trigger => trigger.card.name === "sha",
			async content(event, trigger) { trigger.getParent("phaseUse").skipped = true; },
		};
		a.addSkill("ai07_first_attack");
		await a.phaseUse();
		const first = a.getHistory("useCard").find(e => e.card.name === "sha");
		check(first?.targets[0] === target && target.isDead() && other.isAlive(), "未减员", first?.targets[0]?.name1);
	} else if (kind === "defense") {
		if (b.countCards("h")) await show(b);
		const hit = direct ? get.guozhanFocus(a, b, { direct }) : plan();
		check(hit?.certain === (flag === "certain") && (hit.certain || hit.action[flag]), "防御误判", hit);
		if (hp) check(hit.action.fatalCounter === (hp === 1), "刚烈威胁", hit);
		if (!hit.certain) check(!hit.parts.finish, "不能预支胜利");
	} else if (kind === "support") {
		if (setup !== "private") await show(d);
		if (setup === "turned") await d.turnOver();
		if (setup === "skip") d.skip("phaseUse");
		if (["lose", "discard"].includes(setup)) {
			check(plan().action.support === 1, "变化前应能追击");
			await d.discard(d.getCards(setup === "lose" ? "e" : "h"));
		}
		const hit = plan(b, setup === "source" ? { source: d } : {});
		check(hit?.action.support === expected && hit.parts.followUp === expected, "支援计数", hit);
	} else if (kind === "fog") {
		const holder = game.players[seat];
		check(!holder.getKnownCards(a).length, "初始手牌已泄露");
		const before = plan();
		check(before?.action.uncertain && !before.certain && !before.action.defense, "未知牌泄露", before);
		if (reveal) {
			await show(holder);
			const after = plan();
			check(after.action.defense === defense && after.certain !== defense, "公开后未重算", after);
		} else {
			const hidden = holder.getCards("h")[0];
			const name = hidden.name;
			try {
				for (const alternative of ["sha", "shan", "tao", "jiu"]) {
					hidden.name = alternative;
					check(JSON.stringify(before) === JSON.stringify(plan()), "暗牌影响可见决策", alternative);
				}
			} finally { hidden.name = name; }
		}
	} else if (kind === "end") {
		if (setup === "armor") await b.changeHujia(1);
		if (setup === "chain") await b.link();
		if (setup === "offturn") _status.currentPhase = b;
		const hit = plan();
		check((hit.parts.finish > 0) === ["last", "friends", "offturn"].includes(setup), "终局判断", hit);
		if (setup === "unshown") check(!hit.action.reward, "暗置获奖");
		if (setup === "armor") check(!hit.action.lethal, "忽略护甲");
		if (setup === "chain" || setup === "hidden") check(hit.action.uncertain && !hit.certain, "忽略未知");
		if (setup === "offturn") check(!hit.action.urgent && !hit.parts.continuation, "回合外追击");
	} else if (kind === "jin") {
		const { guozhanCharacterEnabled, guozhanCharacterFactions } = await import("/mode/guozhan/src/pool.js");
		const id = b.name1, info = lib.character[id];
		const key = pack ? "guozhan_buchen_" + pack : "guozhan_hanjin_jin";
		const enabled = (mode, jin = true, adaptation = true, allow = true) => guozhanCharacterEnabled({
			hanjinAdaptation: adaptation, factions: { jin }, packs: { [pack ? key : "guozhan_default"]: allow },
		}, id, info, key, mode);
		const printed = guozhanCharacterFactions(info);
		check(printed.includes("jin") && printed.includes(group) && guozhanCharacterFactions(lib.character[b.name2]).includes(group), "印刷势力", printed);
		check(enabled("hanjin") && !enabled("normal") && !enabled("hanjin_shibei") && !enabled("hanjin", false)
			&& !enabled("hanjin", true, false) && !enabled("hanjin", true, true, false), "晋准入");
		const friend = a.identity === group;
		check(get.guozhanPublicGroup(a, b) === group && (get.rawAttitude(a, b) > 0) === friend &&
			(plan() === null) === friend && get.guozhanCampThreat(a, group) > 0, "声明势力");
	} else {
		const score = (player, engine) => get.guozhanFocusScore(a, player, { card, engine });
		if (setup === "nested") {
			let count = 0;
			get.guozhanRecordFocus = () => {
				count++;
				if (count === 1) check(score(b, 17) === 17, "发生嵌套");
			};
			try { check(score(b, 3) > 3 && count === 1, "重复加分", count); }
			finally { delete get.guozhanRecordFocus; }
		} else if (setup === "invalid") {
			const original = get.guozhanVisibleRank;
			try {
				get.guozhanVisibleRank = () => Number.NaN;
				check(score(b, 3) === 3 && Number.isFinite(get.rawAttitude(a, b)), "非有限值传播");
			} finally { get.guozhanVisibleRank = original; }
			check(score(b, 3) > 3, "未恢复");
		} else {
			const engine = setup === "zero" ? 0 : setup === "veto" ? -3 : 3;
			check(score(setup === "ally" ? c : setup === "self" ? a : b, engine) === engine, "未保留原分");
		}
	}
}
