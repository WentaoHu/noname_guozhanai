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

const shared = {
	seed: 521, bots: "all", commanders: false, decisions: [],
	deck: ["sha:spade", "shan:heart", "tao:heart", "sha:club", "sha:diamond", "shan:diamond"],
};
const shu = { main: "gz_liubei", vice: "gz_weiyan", identity: "shu", shown: 1 };
const wei = { main: "gz_caocao", vice: "gz_yuejin", identity: "wei", shown: 1 };

export const scenarios = [
	{
		...shared, name: "AI-01B 断肠按新档移除乐进而保留曹操",
		players: [opposite, wei, { main: "gz_caiwenji", vice: "gz_jiling", identity: "qun", hp: 1, shown: 1 }, shu],
		action: { type: "damage", player: 2, target: 3 },
		expect: { disabledAvatars: [false, true], skills: { gz_duanchang: 1 }, hasSkills: { gz_jianxiong: true, gz_xiaoguo: false } },
	},
	{
		...shared, name: "AI-01B 暴凌已明置时即使高档副将也按规则移除",
		players: [opposite, { main: "gz_sp_dongzhuo", vice: "gz_diaochan", identity: "qun", hp: 3, maxHp: 4 }, wei, shu],
		action: { type: "phaseUse", player: 2 },
		expect: { maxHp: 7, hp: 6, vice: "gz_shibing2qun", hasSkills: { fake_benghuai: true } },
	},
	{
		...shared, name: "AI-01B 典财失牌补手后换掉三档副将",
		players: [shu, { ...wei, hand: ["guohe:spade"] },
			{ main: "gz_lvfan", vice: "gz_chendong", identity: "wu", hp: 1, maxHp: 3, shown: 1, hand: ["sha:heart"] },
			{ main: "gz_lvbu", vice: "gz_jiling", identity: "qun", shown: 1 }],
		characterPool: ["gz_sunquan"], expectPlayer: 3,
		action: { type: "phaseUse", player: 2 },
		expect: { vice: "gz_sunquan", skills: { gz_diancai: 1, mayChangeVice: 1 } },
	},
	decision("shu", "gz_guanyu", "gz_zhangfei", 49, ["gz_zhurong", "gz_liubei"], "gz_zhangfei"),
	decision("han", "gz_han_wangyun", "gz_han_jianshuo", 50, ["gz_han_zhangrang"], "gz_han_jianshuo"),
	decision("wei", "gz_zhangliao", "gz_caocao", 45, ["gz_xuzhu", "gz_xunyu"], "gz_xunyu"),
	decision("wei", "gz_zhangliao", "gz_yuejin", 61, ["gz_xunyu"], "gz_yuejin"),
];
