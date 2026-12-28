const juyi = "gz_bc_juyi_shu";
const invade = { player: 1, skill: "phaseUse", type: "chooseToUse", result: { card: "nanman", target: 2 } };
const end = { player: 1, skill: "phaseUse", type: "chooseToUse", result: false };
const ask = (player, promptIncludes, result) => ({ player, skill: juyi, type: "chooseBool", promptIncludes, result });
const counter = player => [
	{ player, skill: juyi, type: "chooseToUse", result: { card: "sha", target: 1 } },
	{ player: 1, skill: juyi, type: "chooseToUse", result: { card: "shan" } },
];
const source = { main: "gz_xuhuang", vice: "gz_zhangliao", hand: ["nanman:club", "shan:heart"] };
const sunlang = { main: "gz_bc_sunlang", vice: "gz_weiyan", hp: 4, maxHp: 4, hand: ["sha:spade"] };
const ally = { main: "gz_guanyu", vice: "gz_zhangfei", hp: 1 };

const invasion = (name, players, decisions, hp, activations = 1) => ({
	name: "BCX 拒役：" + name,
	seed: 724,
	players,
	deck: ["sha:club", "tao:heart", "shan:diamond"],
	action: { type: "phaseUse", player: 1 },
	decisions: [invade, ...decisions, end],
	expectPlayer: players.length,
	expect: { hp, hand: [], skills: { [juyi]: activations } },
});

export const scenarios = [
	invasion("反击被闪后自己仍免受南蛮伤害且只询问一次", [source, sunlang], [ask(2, "你自己", true), ...counter(2)], 4),
	invasion(
		"先保护一体力角色再放弃保护自己，仅自己受到伤害",
		[source, ally, sunlang],
		[
			ask(3, "关羽", true),
			...counter(3),
			ask(3, "你自己", false),
			{ player: 3, skill: "nanman", type: "chooseToRespond", result: false },
		],
		3
	),
	invasion(
		"分别保护一体力角色和自己，第二次不出杀仅失去一点体力",
		[source, ally, sunlang],
		[
			ask(3, "关羽", true),
			...counter(3),
			ask(3, "你自己", true),
			{ player: 3, skill: juyi, type: "chooseToUse", result: false },
		],
		3,
		2
	),
];
