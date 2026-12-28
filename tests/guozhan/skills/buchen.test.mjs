const scenario = (label, main, action, expect, hand = []) => ({
	name: "不臣·上 " + label, seed: 720,
	players: [
		{ main, vice: "gz_zhangliao", hand, hp: 4, maxHp: 4, identity: "wei" },
		{ main: "gz_guanyu", vice: "gz_zhangfei", hp: 4, maxHp: 4, identity: "shu" },
	],
	deck: ["sha:heart", "shan:diamond", "tao:heart", "jiu:club"],
	action, decisions: [], expectPlayer: 1, expect,
});

const hit = { type: "damage", player: 2, target: 1 };
const redSha = { type: "useCard", player: 2, target: 1, card: "sha" };

export const scenarios = [
	scenario("寄篱每回合防止第二次伤害", "gz_yanbaihu", { type: "sequence", player: 2, plays: [hit, hit] }, { hp: 3, skills: { gz_bc_yijili: 1 } }),
	scenario("寄篱令同一张红杀额外结算", "gz_yanbaihu", redSha, { hp: 3, skills: { gz_bc_yijili: 2 } }),
	scenario("达显每回合首次成为锦囊目标摸一张", "gz_bc_fugu", {
		type: "useCards", player: 2, plays: [{ card: "shunshou", target: 1 }, { card: "guohe", target: 1 }],
	}, { skills: { gz_bc_daxian: 1 } }, ["shan:club", "sha:spade"]),
	scenario("向秀弃牌阶段没有装备时跳过空吟", "gz_bc_xiangxiu", { type: "phaseDiscard", player: 1 }, { hp: 4, skills: { gz_bc_kongyin: 0 } }),
];
scenarios[1].decisions = Array.from({ length: 2 }, () => ({ player: 1, skill: "sha", type: "chooseToUse", result: false }));
scenarios[1].players[1].hand = ["sha:heart"];
scenarios[2].players[1].hand = ["shunshou:spade", "guohe:club"];

const focus = scenario("雉盗指定目标后可连续获得两张牌", "gz_yanbaihu", {
	type: "sequence", player: 1, plays: [
		{ type: "phaseUse" },
		{ type: "damage", target: 2 },
		{ type: "damage", target: 2 },
	],
}, { hand: ["shan:heart", "tao:diamond"], skills: { gz_bc_zhidao_focus: 2 } });
focus.players[1].hand = ["shan:heart", "tao:diamond"];
focus.decisions = [
	{ player: 1, skill: "gz_bc_zhidao", type: "chooseTarget", result: [2] },
	{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
];
scenarios.push(focus);
