const owner = { main: "gz_bq_chengjichengcui", vice: "gz_bq_hufen" };
const other = { main: "gz_caocao", vice: "gz_zhangliao", equip: ["qinglong:spade"] };
export const scenarios = [
	{
		name: "矢·养刀：借用场上攻击范围最长的武器，装备区仍为空",
		seed: 913,
		players: [owner, other],
		deck: ["shan:club"],
		action: { type: "phaseZhunbei", player: 1 },
		decisions: [],
		expect: { range: 4, equip: [] },
	},
	{
		name: "矢·养刀：实体武器优先，不再借用他人更长的武器",
		seed: 913,
		players: [{ ...owner, equip: ["cixiong:spade"] }, other],
		deck: ["shan:club"],
		action: { type: "phaseZhunbei", player: 1 },
		decisions: [],
		expect: { range: 3, equip: ["cixiong:spade"] },
	},
	{
		name: "矢·畜鸣：有杀的其他人可发动，自己不是合法目标",
		seed: 913,
		players: [owner, { ...other, hand: ["sha:heart"] }],
		deck: ["shan:club"],
		action: { type: "phaseUse", player: 2 },
		decisions: [{ player: 2, skill: "phaseUse", type: "chooseToUse", skillOptions: { gz_bq_chuming_use: true }, result: false }],
		expect: { hand: ["sha:heart"] },
	},
	{
		name: "矢·畜鸣：无武器也能借刀，被借刀者拒杀后保留杀与酒",
		seed: 419,
		players: [owner, { ...other, equip: [], hand: ["sha:spade"] }],
		deck: ["shan:club", "tao:heart"],
		action: { type: "phaseUse", player: 2 },
		decisions: [
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_chuming_use", target: 1, cards: [0] } },
			{ player: 2, skill: "gz_bq_chuming_use", type: "chooseControl", result: 1 },
			{ player: 2, skill: "gz_bq_chuming_use", type: "chooseTarget", result: [2] },
			{ player: 1, skill: "jiedao", type: "chooseToUse", result: false },
			{ player: 2, skill: "phaseUse", type: "chooseToUse", skillOptions: { gz_bq_chuming_use: false }, result: false },
		],
		expectPlayer: 1,
		expect: { hand: ["sha:spade"], equip: [], hasSkills: { jiu: true } },
	},
];
