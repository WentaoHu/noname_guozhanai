import { runScenario } from "../harness/team-cases.mjs";
import { questions, scenario } from "../harness/benchmark-cases.mjs";

// A single public seat changes sides. Neither principal can pay four cards
// to undo the flip, so the two drawn cards identify the actual recipient.
const hero = (identity, main, vice, hp, hand = []) => ({
	main: "gz_" + main, vice: "gz_" + vice, identity, hp, shown: 1, hand,
});
const wei = hero("wei", "caopi", "dianwei", 4);
const shu = hero("shu", "zhangfei", "guanyu", 4);
const wu = hero("wu", "sunquan", "lvmeng", 4, ["sha:club:3"]);
const deck = ["shan:diamond:8", "tao:heart:4"];
export const scenarios = [
	hero("shu", "liubei", "huangzhong", 1),
	hero("wu", "ganning", "sunjian", 1),
].map(partner => {
	const pressShu = partner.identity === "shu";
	return {
		name: "AI-07 曹丕放逐 " + (pressShu ? "压制两人蜀方，放过手牌更多的孙权" : "吴方增援后改选孙权"),
		players: [wei, shu, wu, partner], deck, seed: 521, bots: "all", decisions: [],
		action: { type: "damage", player: 2, target: 1 },
		expectPlayer: 1, expect: { hp: 3, skills: { gz_fangzhu: 1 } },
		expectSeats: {
			2: { handNames: pressShu ? ["shan", "tao"] : [] },
			3: { handNames: pressShu ? ["sha"] : ["sha", "shan", "tao"] },
			4: { handNames: [] },
		},
	};
});

// Use the independent AI-02B and AI-02C outcome labels, including the
// recipient actually using the transferred card, not just a target score.
for (const [key, label] of [["give", "下家可行动，交杀并由张飞出杀"], ["blocked", "下家翻面，保留杀"]]) {
	const test = runScenario({ mode: "2v2", key, group: 1, leg: 0, seed: 521, strategy: "baseline" });
	scenarios.push({ ...test, name: "AI-07 刘备仁德 " + label, expectedHit: true });
}
for (const [id, label] of [[3, "两血敌人，咆哮追击补第二杀"], [4, "一血面对明杀，保留红闪"]]) {
	const test = scenario({ seed: 521, strategy: "baseline", leg: 0 }, questions[id - 1]);
	scenarios.push({ ...test, name: "AI-07 关羽武圣 " + label, expectedHit: true });
}

for (const delayed of [true, false]) {
	const liu = hero("shu", "liubei", "weiyan", 3, ["sha:spade:7"]);
	const next = hero("shu", "zhangfei", "guanyu", 4);
	const near = hero("wei", "caocao", "xuzhu", 4);
	const far = hero("wei", "guojia", "caoren", 3);
	if (delayed) next.judge = ["lebu:heart:6"];
	else near.equip = ["dilu:club:5"];
	far.equip = ["jueying:spade:5"];
	scenarios.push({
		name: "AI-07 刘备仁德 " + (delayed ? "张飞有乐，保留杀" : "张飞无射程，保留杀"),
		players: [liu, next, near, far], seed: 521, bots: "all", decisions: [], deck,
		action: { type: "phaseUse", player: 1 },
		expect: { handNames: ["sha"], skills: { gz_rende: 0 }, useTargets: [] },
		expectSeats: { 2: { handNames: [] } },
	});
}
