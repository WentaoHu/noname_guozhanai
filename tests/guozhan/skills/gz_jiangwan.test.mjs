const jiangwan = { main: "gz_jiangwan", vice: "gz_weiyan", hand: ["wuxie:spade", "yuxi:club"] };
const opponent = { main: "gz_huanggai", vice: "gz_zhouyu" };
const unavailable = { gz_hj_beiwu: false, gz_hj_beiwu_wuzhong: false, gz_hj_beiwu_juedou: false };

export const scenarios = [
	{
		name: "黄盖使用南蛮入侵，蒋琬空装备区用手牌无懈可击抵消，不能点备武",
		seed: 12345,
		players: [jiangwan, { ...opponent, hand: ["nanman:club"] }],
		deck: ["sha:heart"],
		action: { type: "useCard", player: 2, card: "nanman", target: 1 },
		decisions: [{ player: 1, skill: "_wuxie", type: "chooseToUse", skillOptions: unavailable, result: { card: "wuxie" } }],
		expectPlayer: 1,
		expect: { hp: 3, hand: ["yuxi:club"], equip: [], discard: ["nanman:club", "wuxie:spade"] },
	},
	{
		name: "蒋琬装备区为空，手中有玉玺也不能发动备武",
		seed: 12345,
		players: [jiangwan, opponent],
		deck: ["sha:heart"],
		action: { type: "phaseUse", player: 1 },
		decisions: [{ player: 1, skill: "phaseUse", type: "chooseToUse", skillOptions: unavailable, result: false }],
		expect: { hand: ["wuxie:spade", "yuxi:club"], equip: [] },
	},
	{
		name: "蒋琬有旧装备，响应无懈可击时仍不能发动备武",
		seed: 12345,
		players: [{ ...jiangwan, equip: ["bagua:spade"], judge: ["lebu:club"] }, opponent],
		deck: ["sha:heart", "shan:club"],
		action: { type: "phaseJudge", player: 1 },
		decisions: [{ player: 1, skill: "_wuxie", type: "chooseToUse", skillOptions: unavailable, result: false }],
		expect: { judge: [], equip: ["bagua:spade"], hand: ["wuxie:spade", "yuxi:club"] },
	},
	{
		name: "蒋琬出牌阶段有旧装备，备武仅提供无中生有和决斗",
		seed: 12345,
		players: [{ ...jiangwan, equip: ["bagua:spade"] }, opponent],
		deck: ["sha:heart"],
		action: { type: "phaseUse", player: 1 },
		decisions: [{
			player: 1, skill: "phaseUse", type: "chooseToUse", result: false,
			skillOptions: { gz_hj_beiwu: false, gz_hj_beiwu_wuzhong: true, gz_hj_beiwu_juedou: true },
		}],
		expect: { equip: ["bagua:spade"] },
	},
];

scenarios.push({
	name: "备武：AI 决斗排除同势力无当飞军，保留敌人",
	seed: 1934,
	players: [
		{ ...opponent, shown: 1 },
		{ ...jiangwan, equip: ["bagua:spade"], hand: [], shown: 1 },
		{ main: "gz_shibing_wudang", vice: "gz_zhaoyun", hp: 1, identity: "shu", shown: 1 },
	],
	deck: ["shan:heart"],
	action: { type: "phaseUse", player: 2 },
	decisions: [{
		player: 2, skill: "phaseUse", type: "chooseToUse", result: false,
		aiTargets: { skill: "gz_hj_beiwu_juedou", card: "bagua", rejected: [3], allowed: [1] },
	}],
	expect: { equip: ["bagua:spade"] },
});
