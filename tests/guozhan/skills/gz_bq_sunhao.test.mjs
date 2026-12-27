export const scenarios = [
	{
		name: "发·孙皓：残蚀用他人手牌和装备替代摸牌",
		seed: 630,
		players: [
			{ main: "gz_bq_sunhao", vice: "gz_sunquan", hp: 3, maxHp: 4 },
			{ main: "gz_caocao", vice: "gz_zhangliao", equip: ["zhuge:club"], hand: ["shan:heart"] },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseDraw", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_canshi", type: "chooseTarget", result: [2] },
		],
		expect: { hand: ["shan:heart", "zhuge:club"], deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"] },
	},
	{
		name: "发·孙皓：击杀敌方后在国战正常奖励上多摸一张",
		seed: 630,
		players: [
			{ main: "gz_bq_sunhao", vice: "gz_sunquan", hp: 3, maxHp: 4 },
			{ main: "gz_bq_caorui", vice: "gz_bq_caochun", hp: 1, maxHp: 4 },
			{ main: "gz_caocao", vice: "gz_zhangliao" },
			{ main: "gz_sunquan", vice: "gz_ganning" },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "damage", player: 1, target: 2 },
		decisions: [],
		expect: { hand: ["tao:heart", "sha:club", "shan:diamond"] },
	},
	{
		name: "发·孙皓：敌方击杀孙皓时多摸一张",
		seed: 630,
		players: [
			{ main: "gz_bq_sunhao", vice: "gz_sunquan", hp: 1, maxHp: 4 },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao" },
			{ main: "gz_caocao", vice: "gz_xuhuang" },
			{ main: "gz_sunquan", vice: "gz_ganning" },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "damage", player: 2, target: 1, amount: 1 },
		decisions: [],
		expect: { hand: ["tao:heart", "sha:club", "shan:diamond"] },
		expectPlayer: 2,
	},
	{
		name: "发·孙皓：没有手牌的其他角色替换其摸牌，两种方向互不占用",
		seed: 630,
		players: [
			{ main: "gz_bq_sunhao", vice: "gz_sunquan", hp: 3, maxHp: 4, hand: ["sha:spade", "jiu:diamond"] },
			{ main: "gz_bq_caochun", vice: "gz_xuhuang", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseDraw", player: 2 },
		decisions: [
			{ player: 2, skill: "gz_bq_canshi", type: "chooseBool", result: true },
		],
		expect: { hand: ["sha:spade", "jiu:diamond"] },
		expectPlayer: 2,
	},
	{
		name: "发·孙皓：同一轮孙皓两次摸牌只替换第一次",
		seed: 630,
		players: [
			{ main: "gz_bq_sunhao", vice: "gz_sunquan", hp: 3, maxHp: 4 },
			{ main: "gz_xuhuang", vice: "gz_bq_caochun", equip: ["zhuge:club", "bagua:club"] },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "sequence", player: 1, plays: [{"type": "phaseDraw"}, {"type": "phaseDraw"}] },
		decisions: [
			{ player: 1, skill: "gz_bq_canshi", type: "chooseTarget", result: [2] },
		],
		expect: { hand: ["sha:club", "tao:heart", "bagua:club", "zhuge:club"] },
	},
];
