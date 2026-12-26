const skill = "gz_han_minze";
const owner = { main: "gz_han_luojun", vice: "gz_han_zhujun", hand: ["sha:spade", "shan:heart", "jiu:club", "tao:heart"] };
const target = { main: "gz_sunquan", vice: "gz_ganning", hand: ["sha:diamond", "sha:club"] };
const other = { main: "gz_caocao", vice: "gz_zhangliao", hand: ["shan:club"] };

function choose(result) {
	return { player: 1, skill: "phaseUse", type: "chooseToUse", skillOptions: { [skill]: result !== false }, result };
}

const give = choose({ skill, cards: [0], target: 2 });
const giveTwo = choose({ skill, cards: [0, 1], target: 2 });

export const scenarios = [
	{
		name: "悯泽：双方均非最少，交牌后不能再次发动",
		seed: 12345,
		players: [owner, target, other],
		deck: ["wuzhong:heart", "tao:diamond"],
		action: { type: "phaseUse", player: 1 },
		decisions: [give, choose(false)],
		expect: { handNames: ["jiu", "shan", "tao"], deck: ["wuzhong:heart", "tao:diamond"] },
	},
	{
		name: "悯泽：受赠者原先最少可再用，第二次满足条件也不能第三次发动",
		seed: 12345,
		players: [owner, { ...target, hand: [] }, other],
		deck: ["wuzhong:heart", "tao:diamond", "sha:spade"],
		action: { type: "phaseUse", player: 1 },
		decisions: [give, give, choose(false)],
		expect: { deck: ["sha:spade"] },
	},
	{
		name: "悯泽：交两张后自己并列最少，摸一张并解锁第二次",
		seed: 12345,
		players: [owner, { ...target, hand: [...target.hand, "tao:club"] }, { ...other, hand: ["shan:club", "jiu:spade"] }],
		deck: ["wuzhong:heart", "tao:diamond", "sha:spade"],
		action: { type: "phaseUse", player: 1 },
		decisions: [giveTwo, give, choose(false)],
		expect: { deck: ["sha:spade"] },
	},
	{
		name: "悯泽：同回合第二个出牌阶段恢复限一次",
		seed: 12345,
		players: [owner, { ...target, hand: [] }, { ...other, hand: [] }],
		deck: ["wuzhong:heart", "tao:diamond"],
		action: { type: "turn", player: 1, phases: ["phaseUse", "phaseUse"] },
		decisions: [give, { ...choose(false), skillOptions: { [skill]: true } }, give, choose(false)],
		expect: { deck: ["tao:diamond"], phases: ["phaseUse", "phaseUse"] },
	},
];
