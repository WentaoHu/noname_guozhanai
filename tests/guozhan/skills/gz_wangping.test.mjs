const attacker = { main: "gz_liubei", vice: "gz_guanyu", skills: ["gz_wudang"], hand: ["sha:diamond:5"] };
const victim = { main: "gz_zhangliao", vice: "gz_xuzhu", hp: 3, maxHp: 4 };
const attack = { type: "useCard", player: 1, card: "sha", target: 2 };
const pass = { player: 2, skill: "sha", type: "chooseToUse", result: false };
const activate = { player: 1, skill: "gz_wudang", type: "chooseBool", result: true };
const setup = {
	seed: 12345,
	players: [attacker, victim],
	deck: ["sha:spade", "tao:heart"],
	action: attack,
	expectPlayer: 2,
};

export const scenarios = [
	{
		...setup,
		name: "无当飞军：回合结束时未防止回复，手牌、装备、判定区各弃一张",
		players: [attacker, { ...victim, hand: ["shan:club"], equip: ["zhuge:diamond"], judge: ["lebu:heart"] }],
		action: { type: "turn", player: 1, phases: ["phaseUse"] },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { card: "sha", target: 2 } },
			pass, activate,
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
			...[1, 2, 3].map(() => ({ player: 2, skill: "gz_wudang_block", type: "chooseToDiscard", result: [0] })),
		],
		expect: { hand: [], equip: [], judge: [], marks: {}, discard: ["sha:diamond", "shan:club", "zhuge:diamond", "lebu:heart"] },
	},
	{
		...setup,
		name: "无当飞军：濒死前已生效，华佗的红牌桃被防止，第二次回复生效",
		players: [attacker, { ...victim, hp: 1 }, { main: "gz_huatuo", vice: "gz_lijue", hand: ["sha:diamond:5:fire", "tao:heart:6"] }],
		decisions: [
			pass, activate,
			{ player: 3, skill: "_save", type: "chooseToUse", result: { skill: "gz_qun_jishi", card: "sha" } },
			{ player: 3, skill: "_save", type: "chooseToUse", result: { card: "tao" } },
		],
		expect: { hp: 1, marks: {}, discard: ["sha:diamond", "sha:diamond", "tao:heart"], skills: { gz_wudang: 1, gz_wudang_block: 1 } },
	},
	{
		...setup,
		name: "无当飞军：杀造成伤害时可以放弃发动",
		decisions: [pass, { ...activate, result: false }],
		expect: { hp: 2, skills: { gz_wudang: 0 } },
	},
	{
		...setup,
		name: "无当飞军：杀造成伤害时发动并留下数字标记",
		decisions: [pass, activate],
		expect: { hp: 2, marks: { gz_wudang_block: 1 }, skills: { gz_wudang: 1 } },
	},
];
