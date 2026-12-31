const fire = "sha:heart:4:fire:yingbian_damage";
const material = "huoshaolianying:heart";

function scene(name, hp, hand) {
	return {
		name: "SKILL-02 第五批 通法 " + name,
		seed: 527, hanjin: true, commanders: false, bots: "all", decisions: [],
		players: [
			{ main: "gz_hanjin_jin_jiachong", vice: "gz_hanjin_jin_zhanghua", identity: "jin", shown: 1, hp, maxHp: 4, hand: [fire, material] },
			{ main: "gz_lvmeng", vice: "gz_sunquan", identity: "wu", shown: 1, hp: 4, maxHp: 4 },
			{ main: "gz_caocao", vice: "gz_zhangliao", identity: "wei", shown: 1, hp: 4, maxHp: 4, hand: ["tao:heart"] },
			{ main: "gz_huangzhong", vice: "gz_zhangfei", identity: "shu", shown: 1, hp: 4, maxHp: 4 },
		],
		deck: ["tiesuo:heart", "sha:club", "shan:heart", "tao:club"],
		action: { type: "useCard", player: 1, target: 2, card: "sha" },
		expect: { hand },
		expectSeats: { 2: { hp: 2 } },
	};
}

export const scenarios = [
	scene("一血已满足残躯，保留火烧连营且火杀仍造成两伤", 1, [material]),
	scene("两血尚不满足残躯，可支付火烧连营使火杀造成两伤", 2, []),
];
