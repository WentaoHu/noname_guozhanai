const players = [
	{ main: "gz_guosi", vice: "gz_diaochan" },
	{ main: "gz_caocao", vice: "gz_zhangliao" },
	{ main: "gz_sunquan", vice: "gz_ganning", equip: ["jueying:spade"] },
	{ main: "gz_liubei", vice: "gz_guanyu" },
];

function scenario(name, suits, decisions, expect, seat = 3) {
	const hand = [...suits.map(suit => "tiesuo:" + suit), "shan:heart"];
	return {
		name: "郭汜伺盗：" + name,
		seed: 12345,
		players: [{ ...players[0], hand }, ...players.slice(1)],
		deck: ["sha:club", "tao:diamond"],
		action: { type: "useCards", player: 1, plays: suits.map((_, i) => ({ card: "tiesuo", target: Array.isArray(seat) ? seat[i] : seat })) },
		decisions: [pass, pass, ...decisions],
		expect,
	};
}

// 预设孙权放弃锦囊的无懈响应。若多问一次发动或选目标，决策队列就会报错。
const pass = { player: 3, skill: "_wuxie", type: "chooseToUse", result: false };
const activate = { player: 1, skill: "gz_hj_sidao", type: "chooseCard", result: { card: "shan" } };
function redAttack(again) {
	const cards = ["lianjunshengyan", "sha"];
	if (again) cards.push("lianjunshengyan");
	return {
		name: again ? "郭汜伺盗：顺手牵羊后再次同色指定有牌的孙权，本回合不再发动" : "郭汜伺盗：红桃联军盛宴和红桃火杀均指定孙权，结算后直接用闪顺走孙权摸的牌",
		seed: 12345,
		players: [
			{ ...players[0], hand: ["lianjunshengyan:heart:1", "sha:heart:4:fire", "shan:heart:2", ...(again ? ["lianjunshengyan:diamond:7"] : [])], equip: ["qinglong:spade:5"], hp: 4, maxHp: 4 },
			players[1],
			{ ...players[2], equip: [] },
			players[3],
		],
		deck: ["jiu:club", "sha:diamond", "tao:heart", "sha:spade", "shan:diamond"],
		action: { type: "useCards", player: 1, plays: cards.map(card => ({ card, target: 3 })) },
		decisions: [pass, pass, { ...pass, skill: "sha" }, activate, pass, ...(again ? [pass, pass] : [])],
		expect: { hand: again ? ["jiu:club", "sha:diamond", "tao:heart"] : ["jiu:club", "sha:diamond"], skills: { gz_hj_sidao: 1 } },
	};
}

export const scenarios = [
	scenario("同色但改换目标不触发", ["club", "spade"], [], {
		hand: ["shan:heart"], skills: { gz_hj_sidao: 0 },
	}, [2, 3]),
	redAttack(false),
	redAttack(true),
	scenario("首次取消后第三张同色牌仍可发动", ["club", "spade", "club"], [{ ...activate, result: false }, pass, activate, pass], {
		hand: ["jueying:spade"], skills: { gz_hj_sidao: 1 },
	}),
	scenario("两张黑牌指定远处有绝影的孙权，选闪后直接顺走绝影", ["club", "spade"], [activate, pass], {
		hand: ["jueying:spade"], discard: ["tiesuo:club", "tiesuo:spade", "shan:heart"], skills: { gz_hj_sidao: 1 },
	}),
	scenario("两张红牌结算后可以取消，保留手牌", ["heart", "diamond"], [{ ...activate, result: false }], {
		hand: ["shan:heart"], skills: { gz_hj_sidao: 0 },
	}),
	scenario("异色不触发", ["club", "heart"], [], { hand: ["shan:heart"], skills: { gz_hj_sidao: 0 } }),
	scenario("共同目标无牌可取时不询问", ["club", "spade"], [], { hand: ["shan:heart"], skills: { gz_hj_sidao: 0 } }, 2),
];
