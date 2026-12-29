const opposite = { main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" };

function decision(identity, main, vice, amount, characterPool, expected) {
	return {
		name: `AI-01B ${amount} 分 · ${vice} ${expected === vice ? "保留副将" : "换副并选高档候选"}`,
		seed: 521, bots: "all", deck: ["sha:spade", "shan:heart", "tao:heart"], decisions: [],
		players: [opposite, { main, vice, identity }], characterPool,
		action: { type: "mayChangeVice", player: 2, amount },
		expect: { main, vice: expected },
	};
}

export const scenarios = [
	decision("shu", "gz_guanyu", "gz_zhangfei", 49, ["gz_zhurong", "gz_liubei"], "gz_liubei"),
	decision("han", "gz_han_wangyun", "gz_han_jianshuo", 50, ["gz_han_zhangrang"], "gz_han_jianshuo"),
	decision("wei", "gz_zhangliao", "gz_caocao", 45, ["gz_xuzhu", "gz_xunyu"], "gz_xunyu"),
	decision("wei", "gz_zhangliao", "gz_yuejin", 61, ["gz_xunyu"], "gz_yuejin"),
];
