export const scenarios = [
	{
		name: "弩·杨奉与韩暹：汉势力明置时获得场上装备",
		seed: 413,
		players: [
			{ main: "gz_bq_yangfenghanxian", vice: "gz_han_liuxie", hidden: ["main"], identity: "han" },
			{ main: "gz_caocao", vice: "gz_zhangliao", equip: ["zhuge:club"] },
		],
		deck: ["sha:club"],
		action: { type: "showCharacter", player: 1 },
		decisions: [{ player: 1, skill: "gz_bq_bajia", type: "chooseTarget", result: [2] }],
		expect: { equip: ["zhuge:club"] },
		expectPlayer: 1,
	},
];
