const lingtong = { main: "gz_xusheng", vice: "gz_lingtong", identity: "wu", shown: 1 };
const ally = { main: "gz_re_lusu", vice: "gz_dingfeng", identity: "wu", shown: 1 };
const zhuge = { main: "gz_zhugeliang", vice: "gz_huangyueying", identity: "shu", shown: 1 };
const wei = { main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei", shown: 1 };
const mounts = ["dilu:club", "chitu:heart"];
const pearl = "dinglanyemingzhu:diamond";
const hidden = { ...wei, identity: "unknown", hidden: ["main", "vice"], shown: 0 };
const base = { bots: "all", seed: 800, decisions: [], deck: ["sha:spade", "sha:club", "shan:diamond"] };
const use = { type: "phaseUse", player: 2 };
const prepare = { type: "phaseZhunbei", player: 1 };
const end = { type: "phaseJieshu", player: 1 };
const judge = { type: "turn", player: 1, phases: ["phaseZhunbei", "phaseJudge", "phaseDraw"] };

export const scenarios = [
	{
		...base, name: "凌统诸葛亮AI 观星 结束阶段压低敌方下家摸牌",
		players: [zhuge, wei, ally],
		deck: ["sha:spade", "sha:club", "sha:diamond", "sha:heart", "shan:diamond", "tao:heart", "sha:club", "sha:diamond"],
		action: { type: "sequence", player: 1, plays: [prepare, { type: "phaseDraw" }, end, { type: "draw", amount: 2, player: 2 }] },
		expectPlayer: 2, expect: { hand: ["sha:club", "sha:diamond"], skills: { gz_guanxing: 2 } },
	},
	{
		...base, name: "凌统诸葛亮AI 勇进 不搬明牌队友的双马和宝物",
		players: [{ ...ally, equip: [...mounts, pearl] }, lingtong, wei, zhuge],
		action: use, expectPlayer: 1, expect: { equip: [...mounts, pearl], skills: { yongjin: 0 } },
	},
	{
		...base, name: "凌统诸葛亮AI 观星 解不了乐也要保住后面的兵",
		players: [{ ...zhuge, judge: ["bingliang:spade", "lebu:club"] }, wei, ally, lingtong],
		deck: ["sha:club", "sha:spade", "tao:diamond", "wuzhong:diamond", "sha:diamond"],
		action: judge, expect: { hand: ["tao:diamond", "wuzhong:diamond"], skills: { gz_guanxing: 1 } },
	},
	{
		...base, name: "凌统诸葛亮AI 勇进 暗将的双马与定澜夜明珠移到己方空栏",
		players: [{ ...hidden, equip: [...mounts, pearl] }, { ...lingtong, equip: ["baiyin:club"] }, ally, zhuge],
		action: use, expectPlayer: 1, expect: { equip: [], skills: { yongjin: 1, equip: 3 } },
	},
	{
		...base, name: "凌统诸葛亮AI 勇进 同一空栏不能重复算作三次收益",
		players: [{ ...wei, equip: ["bagua:club"] }, lingtong, { ...zhuge, equip: ["baiyin:club"] }, { main: "gz_lvbu", vice: "gz_jiling", shown: 1, equip: ["tengjia:club"] }],
		action: use, expectPlayer: 2, expect: { equip: [], skills: { yongjin: 0 } },
	},
	{
		...base, name: "凌统诸葛亮AI 观星 按顺序解兵乐并摸到桃和无中",
		players: [{ ...zhuge, judge: ["bingliang:spade", "lebu:club"] }, wei, ally, lingtong],
		deck: ["tao:diamond", "sha:heart", "sha:club", "wuzhong:heart", "sha:spade"],
		action: judge, expect: { judge: [], hand: ["tao:diamond", "wuzhong:heart"], skills: { gz_guanxing: 1 } },
	},
	{
		...base, name: "凌统诸葛亮AI 观星 自己摸两张后让敌方下家乐不思蜀",
		players: [zhuge, { ...wei, judge: ["lebu:club"] }, ally, lingtong],
		deck: ["sha:heart", "tao:diamond", "sha:club", "wuzhong:heart", "sha:heart"],
		action: prepare, expect: { deck: ["wuzhong:heart", "tao:diamond", "sha:club", "sha:heart", "sha:heart"] },
	},
	{
		...base, name: "凌统诸葛亮AI 观星 全放底后结束阶段给队友解兵并送桃",
		players: [zhuge, { main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", shown: 1, judge: ["bingliang:spade"] }, wei],
		deck: ["sha:spade", "sha:club", "sha:diamond", "sha:heart", "shan:diamond", "sha:diamond", "tao:heart", "sha:club"],
		action: { type: "sequence", player: 1, plays: [prepare, { type: "phaseDraw" }, end] },
		expect: { skills: { gz_guanxing: 2 }, deck: ["sha:club", "tao:heart", "sha:spade", "sha:club", "sha:diamond", "sha:diamond"] },
	},
];
