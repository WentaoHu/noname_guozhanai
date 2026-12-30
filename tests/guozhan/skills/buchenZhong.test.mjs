const scene = (label, main, action, expect, hand = [], decisions = []) => ({
	name: "BCZ 不臣·中 " + label,
	seed: 724,
	players: [
		{ main, vice: "gz_zhangliao", identity: "wei", hp: 4, maxHp: 4, hand },
		{ main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", hp: 4, maxHp: 4 },
	],
	deck: ["sha:heart", "shan:diamond", "tao:heart", "jiu:club", "sha:spade", "sha:club"],
	action,
	decisions,
	expectPlayer: 1,
	expect,
});
const hit = { type: "damage", player: 2, target: 1 };
const answer = (skill, type, result, player = 1) => ({ player, skill, type, result });
const attack = { type: "useCard", player: 1, target: 2, card: "sha" };
const miss = answer("sha", "chooseToUse", false, 2);
export const scenarios = [
	scene("叠浪等体力加伤", "gz_bc_caimaozhangyun", attack, { hp: 2, skills: { gz_bc_dielang: 1 } }, ["sha:heart"], [miss]),
	scene("叠浪不同体力不加伤", "gz_bc_caimaozhangyun", attack, { hp: 2, skills: { gz_bc_dielang: 0 } }, ["sha:heart"], [miss]),
	scene("靖德无暗将不减伤", "gz_bc_xujing", hit, { hp: 3, skills: { gz_bc_jingde: 0 } }),
	scene(
		"清忠可以选择自己",
		"gz_bc_luzhi",
		{ type: "phaseUse", player: 1 },
		{ hand: ["sha:heart", "shan:diamond"] },
		[],
		[
			answer("gz_bc_qingzhong", "chooseBool", true),
			answer("phaseUse", "chooseToUse", false),
			answer("gz_bc_qingzhong_swap", "chooseTarget", [1]),
		]
	),
	scene("忠勤无疏时不干预伤害", "gz_xf_huangquan", hit, { hp: 3, hasSkills: { gz_bc_zhongqin: true } }),
	scene(
		"逐流连续伤害牌仅回复一次",
		"gz_bc_caimaozhangyun",
		{ type: "useCards", player: 1, plays: [attack, attack] },
		{ hp: 4, skills: { gz_bc_zhuliu: 2 } },
		["sha:heart", "sha:club"],
		[miss, miss]
	),
];
scenarios[0].expectPlayer = scenarios[1].expectPlayer = 2;
scenarios[1].players[1].hp = 3;
scenarios[3].players[1].hand = ["tao:club", "sha:heart"];
scenarios[5].players[0].hp = 3;

const compare = scene(
	"居丧拼点结束取回牌",
	"gz_bc_liuji",
	{ type: "compare", player: 1, target: 2 },
	{ hand: ["sha:heart"], skills: { gz_bc_jusang: 1 } },
	["sha:heart"],
	[answer("game", "chooseToCompare", [0, 0]), answer("gz_bc_jusang", "chooseBool", true)]
);
compare.players[1].hand = ["shan:diamond"];
scenarios.push(compare);
const reveal = scene(
	"靖德明置来源后减伤",
	"gz_bc_xujing",
	hit,
	{ hp: 4, skills: { gz_bc_jingde: 1 } },
	[],
	[answer("gz_bc_jingde", "chooseTarget", [2])]
);
reveal.players[1].hidden = ["main"];
scenarios.push(reveal);

const cards = scene(
	"荐极保留每势力一张荐并摸差额",
	"gz_bc_sunziliufang",
	hit,
	{ hp: 3, hand: ["sha:heart"], skills: { gz_bc_jianji: 1 } },
	[],
	[answer("gz_bc_jianji", "chooseButton", [0])]
);
cards.characterPool = ["gz_caocao", "gz_simayi", "gz_sunquan"];
scenarios.push(cards);
const hurt = scene("贿生无用牌记录不防止伤害", "gz_bc_huanghao", hit, { hp: 3, skills: { gz_bc_huisheng: 0 } }, ["shan:heart"]);
scenarios.push(hurt);
