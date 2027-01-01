const luxun = { main: "gz_luxun", vice: "gz_lvmeng", identity: "wu", shown: 1, hand: ["shan:heart"] };
const wei = { main: "gz_xuzhu", vice: "gz_zhanghe", identity: "wei", shown: 1, hand: ["lebu:heart"] };
const ally = { main: "gz_zhangliao", vice: "gz_xiahouyuan", identity: "wei", shown: 1, hand: ["juedou:spade"] };
const shared = {
	seed: 521, bots: "all", commanders: false, decisions: [],
	deck: ["sha:spade", "shan:heart", "tao:heart", "sha:club", "shan:diamond"],
};
const first = { type: "useCard", player: 3, card: "juedou", target: 2 };
const nextTurn = { type: "turn", player: 1, phases: ["phaseUse"] };

export const scenarios = [
	...[
		["可支付但主动拒绝", ["shan:heart:11", "shan:diamond:3"]],
		["两张黑牌无法支付", ["sha:club:6", "guohe:spade:3"]],
	].map(([label, hand]) => ({
		name: "度势 受令者" + label + "时显示拒绝火烧",
		seed: 800, bots: true, inpile: true, commanders: true,
		deck: ["shan:heart:11", "shan:diamond:3", "tao:heart:4", "sha:heart:10"],
		players: [
			{ main: "gz_han_dongcheng", vice: "gz_han_wangrong", identity: "han", shown: 1, hand },
			{ ...wei, hand: [] }, { ...ally, hand: [] },
			{ main: "gz_zhangfei", vice: "gz_huangyueying", identity: "shu", shown: 1 },
			{ ...luxun, equip: ["bagua:club:2", "qinglong:spade:5", "dilu:diamond:5"], hand: ["sha:heart:10"] },
		],
		action: { type: "sequence", player: 5, plays: [{ type: "discardEquip" }, { type: "phaseUse" }] },
		decisions: [{ player: 1, type: "chooseCard", skill: "gz_duoshi_burn", result: false }],
		expectPlayer: 1, expect: { useTargets: [], handNames: hand.map(card => card.split(":")[0]).sort() }, expectPopup: "拒绝火烧",
	})),
	{
		...shared, name: "谦逊 未见发动前允许试探",
		players: [wei, luxun, ally],
		action: nextTurn, expect: { useTargets: [["lebu", 2]] },
		expectSeats: { 2: { skills: { gz_qianxun: 1 }, judge: [] } },
	},
	{
		...shared, name: "谦逊 首次试探后仍可在本回合对陆逊用乐",
		players: [wei, luxun, ally],
		action: { type: "sequence", player: 1, plays: [first, { type: "phaseUse" }] },
		expect: { useTargets: [["lebu", 2]] },
		expectSeats: { 2: { skills: { gz_qianxun: 1 }, judge: ["lebu:heart"] } },
	},
	{
		...shared, name: "谦逊 旁观决斗被挡后下回合保留乐",
		players: [wei, luxun, ally],
		action: { type: "sequence", player: 1, plays: [first, nextTurn] },
		expect: { useTargets: [], handNames: ["lebu"] },
		expectSeats: { 2: { skills: { gz_qianxun: 1 }, judge: [] } },
	},
	{
		...shared, name: "谦逊 唯一合法目标仍对陆逊用乐",
		players: [wei, luxun],
		action: nextTurn, expect: { useTargets: [["lebu", 2]] },
		expectSeats: { 2: { judge: ["lebu:heart"] } },
	},
	{
		...shared, name: "断肠 移除失效副将后魏兵头像点亮",
		players: [luxun, { ...wei, main: "gz_caocao", vice: "gz_yuejin", hand: [] },
			{ main: "gz_caiwenji", vice: "gz_jiling", identity: "qun", hp: 1, shown: 1 },
			{ main: "gz_liubei", vice: "gz_weiyan", identity: "shu", shown: 1 }],
		action: { type: "sequence", player: 2, plays: [{ type: "damage", target: 3 }, { type: "removeCharacter", slots: [1] }] },
		expect: { vice: "gz_shibing1wei", disabledAvatars: [false, false], hasSkills: { gz_jianxiong: true, gz_xiaoguo: false } },
	},
];
