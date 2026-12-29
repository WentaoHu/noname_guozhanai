const listener = { main: "gz_bq_caifuren", vice: "gz_jiaxu", hp: 2, maxHp: 3 };
const other = { main: "gz_caocao", vice: "gz_zhangliao" };
export const scenarios = [
	{
		name: "矢·窃听：其他人未使用手牌，结束阶段摸一张",
		seed: 12345, players: [listener, other], deck: ["tao:heart", "shan:diamond"],
		action: { type: "phaseJieshu", player: 2 },
		decisions: [{ player: 1, skill: "gz_bq_qieting", type: "chooseBool", result: true }],
		expectPlayer: 1, expect: { hand: ["tao:heart"] },
	},
	...[
		["装备", [0], { equip: ["bagua:club"], hand: [] }],
		["摸牌", [1], { equip: [], hand: ["tao:heart"] }],
		["取消", false, { equip: [], hand: [], skills: { gz_bq_qieting: 0 } }],
	].map(([name, result, expect]) => ({
		name: "矢·窃听：直接选择" + name,
		seed: 12345, players: [listener, { ...other, equip: ["bagua:club"] }], deck: ["tao:heart", "shan:diamond"],
		action: { type: "phaseJieshu", player: 2 },
		decisions: [{ player: 1, skill: "gz_bq_qieting", type: "chooseButton", forced: false, result }],
		expectPlayer: 1, expect,
		expectSeats: { 2: { equip: name === "装备" ? [] : ["bagua:club"] } },
	})),
	{
		name: "矢·献州：送出全部装备，回复一点，获得者对指定目标造成一点伤害",
		seed: 12345, players: [{ ...listener, equip: ["qinglong:spade"] }, other, { main: "gz_sunquan", vice: "gz_ganning", hp: 4 }],
		deck: ["tao:heart", "sha:diamond"],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_xianzhou", cards: [], target: 2 } },
			{ player: 2, skill: "gz_bq_xianzhou", type: "chooseTarget", result: [3] },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", skillOptions: { gz_bq_xianzhou: false }, result: false },
		],
		expectPlayer: 3, expect: { hp: 3 },
	},
];
