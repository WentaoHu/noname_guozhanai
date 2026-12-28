const scene = (label, main, action, expect, hand = [], decisions = []) => ({
	name: "BCX 不臣·下 " + label,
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
	scene("恃才单点伤害摸两张", "gz_xuyou", hit, { hp: 3, hand: ["sha:heart", "shan:diamond"] }),
	scene("恃才多点伤害弃全部手牌", "gz_xuyou", { ...hit, amount: 2 }, { hp: 2, hand: [] }, ["sha:heart", "jiu:club", "tao:diamond"]),
	scene("公清保留伤害", "gz_panjun", attack, { hp: 3, skills: { gz_bc_gongqing: 1 } }, ["sha:heart"], [miss]),
	scene("忠绝未横置不防伤", "gz_bc_huoyi", hit, { hp: 3, skills: { gz_bc_zhongjue: 0 } }, ["sha:club"]),
	scene(
		"祸埋取消杀",
		"gz_bc_yangyanyangzhi",
		{ ...attack, player: 2, target: 1 },
		{ hp: 4, hand: [], skills: { gz_bc_huomai: 1 } },
		["sha:club"],
		[answer("gz_bc_huomai", "chooseCard", { card: "sha" })]
	),
	scene(
		"彰定摸牌阶段增加三张",
		"gz_bc_simafu",
		{ type: "phaseDraw", player: 1 },
		{ hand: ["sha:heart", "shan:diamond", "tao:heart", "jiu:club", "sha:spade"] },
		["sha:heart", "jiu:heart", "shan:club"],
		[answer("gz_bc_zhangding", "chooseToDiscard", [0, 1, 2])]
	),
];
scenarios[2].expectPlayer = 2;
scenarios[4].players[1].hand = ["sha:heart"];

const fire = scene(
	"袭射弃装备后无响应",
	"gz_huangzu",
	{ type: "phaseZhunbei", player: 2 },
	{ hp: 2, skills: { gz_bc_xishe: 1 } },
	[],
	[answer("gz_bc_xishe", "chooseToDiscard", [0])]
);
fire.players[0].equip = ["zhuge:club"];
fire.players[1].hp = 3;
fire.expectPlayer = 2;
scenarios.push(fire);
const blood = scene(
	"血路红色基本牌补牌",
	"gz_bc_baoxin",
	{ type: "useCard", player: 1, target: 1, card: "wuzhong" },
	{ skills: { gz_bc_xuelu: 1 }, hand: ["jiu:diamond", "shan:diamond", "tao:heart"] },
	["wuzhong:heart", "jiu:diamond"],
	[answer("gz_bc_xuelu", "chooseToDiscard", [0])]
);
scenarios.push(blood);

const block = scene(
	"公清保留屏江横置但无视防伤",
	"gz_panjun",
	{ type: "damage", player: 1, target: 2 },
	{ hp: 3, hand: [], skills: { gz_bc_gongqing: 1, gz_bc_pingjiang: 1 } },
	[],
	[answer("gz_bc_pingjiang", "chooseToDiscard", [0], 2)]
);
block.players[1].main = "gz_bc_wuyan";
block.players[1].hand = ["shan:club"];
block.expectPlayer = 2;
scenarios.push(block);
const decline = scene(
	"血路黑色基本牌不补牌",
	"gz_bc_baoxin",
	{ type: "useCard", player: 1, target: 1, card: "wuzhong" },
	{ hand: ["shan:diamond"] },
	["wuzhong:heart"],
	[answer("gz_bc_xuelu", "chooseToDiscard", [0])]
);
decline.deck[0] = "sha:club";
scenarios.push(decline);
