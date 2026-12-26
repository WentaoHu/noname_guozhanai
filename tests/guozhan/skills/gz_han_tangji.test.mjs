const valuable = ["tao:diamond:2", "wuxie:spade:13"];
const owner = { main: "gz_han_tangji", vice: "gz_han_liubian", maxHp: 3 };
const ally = { main: "gz_han_fuhuanghou", vice: "gz_han_fuwan", maxHp: 3 };

function aiwu(name, hp, hand, allyHp, partnerHand, paid, checkAlly = false) {
	const decisions = [{ player: 3, skill: "gz_han_aiwu", type: "chooseCard", result: "ai" }];
	if (paid && paid < 3) decisions.push({ player: 1, skill: "gz_han_aiwu", type: "chooseToDiscard", result: "ai" });
	return {
		name: "哀舞：" + name,
		seed: 12345,
		players: [
			{ ...ally, hp: allyHp, hand: partnerHand },
			{ main: "gz_caocao", vice: "gz_zhangliao" },
			{ ...owner, hp, hand },
		],
		deck: ["shan:spade", "tao:heart"],
		action: { type: "damage", player: 2, target: 1 },
		decisions,
		expectPlayer: checkAlly ? 1 : 3,
		expect: checkAlly ? { hp: allyHp, hand: [], skills: { gz_han_aiwu: 1 } } : {
			hand: hand.slice(paid).map(spec => spec.split(":").slice(0, 2).join(":")),
			hp: paid ? Math.min(3, hp + 1) : hp,
			skills: { gz_han_aiwu: Number(paid > 0) },
		},
	};
}

export const scenarios = [
	aiwu("唐姬满血，队友仍有两血时即使有普通牌也不发动", 3, ["sha:club", "sha:diamond"], 3, ["sha:heart"], 0),
	aiwu("唐姬满血，伏皇后受伤后还有两血，保留无懈和桃", 3, valuable, 3, ["sha:club"], 0),
	aiwu("双方受伤，只有桃和无懈时不凑数", 2, valuable, 3, ["sha:club"], 0),
	aiwu("双方受伤，唐姬只出一张低价值牌并保留桃和无懈", 2, ["sha:diamond", ...valuable], 3, ["sha:club", "sha:heart"], 1),
	aiwu("唐姬满血，队友仅余一血时用两张普通牌救援", 3, ["sha:heart", "sha:club"], 2, ["sha:diamond"], 2, true),
];
