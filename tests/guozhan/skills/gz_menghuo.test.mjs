const menghuo = { main: "gz_menghuo", vice: "gz_zhurong", identity: "shu", shown: 1, hp: 4, maxHp: 4, equip: ["fangtian:diamond:12", "dilu:club:5", "chitu:heart:5"] };
const zhugeliang = { main: "gz_zhugeliang", vice: "gz_huangyueying", identity: "shu", shown: 1, hp: 1, hand: ["bagua:club:2"] };
const enemy = { main: "gz_caocao", vice: "gz_xuzhu", identity: "wei", shown: 1, hand: ["sha:spade:7"] };
const otherEnemy = { main: "gz_sunquan", vice: "gz_lvmeng", identity: "wu", shown: 1 };

function scene(label, players, recipient, receivesCard, { outOfRange = false, turned = false, enemySeat = 2 } = {}) {
	const equip = outOfRange ? "jueying" : "bagua";
	return {
		name: "孟获再起 AI " + label,
		players, bots: "all", seed: 12345,
		deck: ["tao:heart:4", "shan:diamond:3", "sha:club:6"],
		action: { type: "sequence", player: 1, plays: [
			{ type: "useCard", player: recipient, card: equip, target: recipient },
			{ type: "inRange", player: enemySeat, target: recipient, amount: Number(!outOfRange) },
			...(turned ? [{ type: "turnOver", player: recipient }] : []),
			{ type: "discardEquip", player: 1 },
			{ type: "phaseDiscard", player: 1 },
		] },
		decisions: [],
		expect: { hp: 4, skills: { gz_kongcheng: 1, gz_zaiqi: 1 } },
		expectSeats: {
			[recipient]: { handNames: receivesCard ? ["shan"] : [], hasSkills: { gz_kongcheng_active: !receivesCard } },
		},
	};
}

export const scenarios = [
	scene("满血时保留敌方射程内队友的空城", [menghuo, enemy, zhugeliang, otherEnemy], 3, false),
	scene("敌方够不到时给空城队友补牌", [menghuo, enemy, { ...zhugeliang, hand: ["jueying:spade:5"] }, otherEnemy], 3, true, { outOfRange: true }),
	scene("空城队友紧接着行动时可以补牌", [menghuo, zhugeliang, enemy, otherEnemy], 2, true, { enemySeat: 3 }),
	scene("空城队友虽然是下家但翻面时仍保护空城", [menghuo, zhugeliang, enemy, otherEnemy], 2, false, { enemySeat: 3, turned: true }),
	scene("先结算的回复可能回满时保护空城", [{ ...menghuo, hp: 3 }, enemy, zhugeliang, otherEnemy], 3, false),
];
