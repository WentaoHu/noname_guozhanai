// 一号位也交给引擎，避免击杀奖励摸到杀后，后续选人被脚本截断。
const general = (identity, main, vice, maxHp = 4) => ({
	identity, main: "gz_" + main, vice: "gz_" + vice, hp: maxHp, maxHp, shown: 1,
});
const wei = general("wei", "xuzhu", "dianwei");
const otherWei = general("wei", "zhanghe", "caoren");
const shu = general("shu", "weiyan", "huangzhong");
const wu = general("wu", "ganning", "lvmeng");
const qun = general("qun", "lvbu", "jiling");
const han = general("han", "han_wangyun", "han_hejin");
const lijue = general("qun", "lijue", "pangde");
const zuoci = general("qun", "zuoci", "jiaxu", 3);
const masu = general("shu", "masu", "huangyueying", 3);
const lvfan = general("wu", "lvfan", "zhouyu", 3);
const bian = general("wei", "bianfuren", "zhenji", 3);
const xunyou = general("wei", "xunyou", "zhangliao", 3);
const lingju = general("han", "han_lingju", "han_wangrong", 3);
const pair = general("han", "han_wuqiongzhongji", "han_fuwan", 3);
const attacker = general("wei", "zhanghe", "xiahouyuan");
const duelUser = general("wei", "xuhuang", "caoren");
const hand = (hero, ...cards) => ({ ...hero, hand: cards });
const equip = (hero, ...cards) => ({ ...hero, equip: cards });
const weak = (hero, hp = 1) => ({ ...hero, hp });
const slash = "sha:heart", dodge = "shan:diamond", peach = "tao:heart", remove = "guohe:spade";
const armor = "bagua:club", weapon = "qinglong:spade", duel = "juedou:spade";
const deck = ["sha:club", peach, dodge, slash, "jiu:club", "shan:club", "tao:diamond", "sha:spade", dodge, slash, peach, dodge];
const phase = { type: "phaseUse", player: 2 };
const turn = { type: "turn", player: 2, phases: ["phaseUse"] };
const hit = { type: "damage", player: 2, target: 3 };
const play = (card, target = 3) => ({ type: "useCard", player: 2, card, target });
const sequence = (...plays) => ({ type: "sequence", player: 2, plays });
const twoRemovals = sequence(play("guohe"), play("guohe"));
const fire = hand(lijue, dodge, dodge, "shan:club", "shan:spade", peach);
const noLife = { ...pair, hp: 1, maxHp: 1, vice: "gz_han_dongcheng" };
const victim = weak(general("shu", "liubei", "pangtong", 3));
const savedByVice = weak({ ...lingju, vice: pair.main });
const protect = hand(bian, peach, dodge, dodge);

function scene(name, players, expectPlayer, expect, action = phase, options = {}) {
	return { name: "变包AI " + name, players, expectPlayer, expect, action, bots: "all", seed: 800, deck, decisions: [], ...options };
}

export const scenarios = [
	scene("凶算 队友自选重置雄异", [han, hand(weak(lijue, 2), dodge), general("qun", "mateng", "lvbu"), wei, shu],
		3, { hp: 3, awakened: [], skills: { gz_hj_xiongsuan_reset: 1 } },
		sequence({ type: "awakenSkill", player: 3, slots: ["xiongyi"] }, turn), { deck: [dodge, dodge, dodge, ...deck] }),
	scene("散谣 唯一桃能完成击杀", [han, hand(masu, peach), hand(weak(wei), dodge), weak(shu, 2), weak(wu, 2)],
		3, { inGame: false, skills: { gz_hj_sanyao: 1 } }),
	scene("挽危 不用最后一桃代替暗牌", [han, hand(wu, remove, remove), hand(wei, dodge), hand(bian, peach), shu],
		4, { hand: [peach], skills: { gz_hj_wanwei: 0 } }, play("guohe")),
	scene("挽危 首次放弃后仍能保护队友", [han, wu, hand(weak(wei), slash, peach), hand(bian, peach), shu],
		3, { hand: [peach], skills: { gz_hj_wanwei_cost: 2, gz_hj_wanwei: 1 } }, sequence(
			{ type: "discardFrom", target: 3, card: "sha" }, { type: "draw", player: 4 },
			{ type: "discardFrom", target: 3, card: "tao" }), { deck: [dodge, ...deck] }),
	scene("挽危 保护残血友军装备", [han, hand(wu, remove), equip(weak(wei), armor), hand(bian, dodge), shu],
		3, { equip: [armor], skills: { gz_hj_wanwei: 1 } }, play("guohe")),
	scene("调度 转交白银后接收者摸牌", [han, lvfan, equip(weak(wu), "baiyin:club"), wei, shu],
		2, { equip: ["baiyin:club"], hand: ["sha:club"], skills: { gz_hj_diaodu_draw: 1 } }, { type: "phaseZhunbei", player: 2 }),
	scene("挠袭 上限一不能自杀", [han, hand({ ...lijue, hp: 1, maxHp: 1 }, remove), equip(wei, armor), shu, wu],
		2, { inGame: true, maxHp: 1, skills: { gz_hj_naoxi: 0 } }),
	scene("挠袭 拆完没有目标", [han, hand(lijue, remove), equip(wei, weapon), shu, wu], 2, { maxHp: 4, hand: [] }),
	scene("挠袭 无中不能再次选自己", [han, hand(lijue, "wuzhong:heart"), wei, shu, wu], 2, { maxHp: 4, skills: { gz_hj_naoxi: 0 } }),
	scene("挠袭 复制拆第二家", [han, hand(lijue, remove), equip(wei, weapon), equip(shu, armor), wu],
		4, { equip: [], skills: { gz_hj_naoxi: 1 } }),
	scene("竭缘 弃红闪保桃", [qun, hand(duelUser, duel), hand(weak(lingju), peach, dodge), shu, wu],
		3, { hp: 1, hand: [peach], skills: { gz_han_jieyuan: 1 } }, play("juedou")),
	scene("竭缘 只有红装备也能自救", [qun, otherWei, equip(weak(lingju), "chitu:heart"), shu, wu],
		3, { hp: 1, equip: [], inGame: true }, hit),
	scene("竭缘 主动决斗完成击杀", [qun, hand(weak(lingju), duel, dodge), weak(duelUser, 2), shu, wu],
		3, { inGame: false, skills: { gz_han_jieyuan: 1 } }),
	scene("心疾 印闪不能移除自救将", [qun, hand(attacker, slash, slash), shu, weak(pair), wu],
		4, { main: pair.main, hp: 1, maxHp: 1, inGame: true, skills: { gz_han_xinji: 2 } }),
	scene("心疾 交换主副后除奸仍反伤", [qun, hand(attacker, slash, slash), shu, weak({ ...pair, main: pair.vice, vice: pair.main }), wu],
		2, { hp: 3, skills: { gz_han_xinji: 2 } }, phase, { seed: 845 }),
	scene("心疾 上限耗尽允许印闪", [qun, hand(attacker, slash), shu, { ...pair, hp: 1, maxHp: 1 }, wu],
		4, { inGame: true, main: "gz_shibing_mushun" }),
	scene("除奸 失去自救不冒险", [qun, hand(attacker, slash, slash), shu, noLife, wu],
		4, { inGame: true, skills: { gz_han_chujian: 0 } }),
	scene("除奸 一血明敌有三张牌但三血一闪能承受", [qun, hand(weak(attacker), slash, slash, slash), shu, hand(pair, dodge), wu],
		2, { inGame: false, hp: 0, skills: { gz_han_chujian: 1 } }),
	scene("除奸 三张牌的一血明敌也不能无防冒死", [qun, hand(weak(attacker), slash, slash, slash), shu, noLife, wu],
		4, { inGame: true, skills: { gz_han_chujian: 0 } }),
	scene("除奸 桃不能替代闪抵挡连杀", [qun, hand(weak(attacker), slash, slash, slash), shu, hand(pair, peach), wu],
		4, { skills: { gz_han_chujian: 0 } }),
	scene("除奸 三张牌的健康敌人不值得赌", [qun, hand(attacker, slash, slash, slash), shu, hand(pair, dodge), wu],
		4, { inGame: true, skills: { gz_han_chujian: 0 } }),
	scene("除奸 空手明敌仍发动", [qun, attacker, shu, noLife, wu], 2, { hp: 3, skills: { gz_han_chujian: 1 } }),
	scene("制蛮 致命散谣", [han, hand(masu, dodge), hand(weak(wei), dodge), weak(shu, 2), weak(wu, 2)],
		3, { inGame: false, skills: { gz_hj_sanyao: 1, gz_hj_zhiman: 0 } }),
	scene("制蛮 换座换将保留击杀", [han, hand(masu, dodge), weak(shu, 2), hand(weak(otherWei), dodge), weak(wu, 2)],
		4, { inGame: false }, phase, { seed: 815 }),
	scene("制蛮 友方保留涅槃", [han, masu, hand(victim, dodge), otherWei, wu],
		3, { hp: 3, vice: victim.vice, skills: { gz_hj_zhiman: 1, gz_niepan: 1 } },
		sequence(hit, { ...hit, player: 4 }), { characterPool: ["gz_weiyan", "gz_huangzhong", "gz_zhangfei"] }),
	scene("散谣 非致命保最后一桃", [han, hand(masu, peach), hand(wei, dodge), weak(shu, 2), weak(wu, 2)],
		2, { hand: [peach], skills: { gz_hj_sanyao: 0 } }),
	scene("散谣 有其他牌时仍发动", [han, hand(masu, peach, dodge), hand(wei, dodge), weak(shu, 2), weak(wu, 2)],
		2, { hand: [peach], skills: { gz_hj_sanyao: 1 } }),
	scene("化形 主动积累魂", [han, zuoci, wei, shu, wu], 2, { soulCount: 2, skills: { gz_hj_huaxing: 1 } },
		phase, { characterPool: ["gz_huatuo", "gz_zhangjiao", "gz_lvbu"] }),
	scene("化形 空池跳过", [han, zuoci, wei, shu, wu], 2, { skills: { gz_hj_huaxing: 0 } }),
	scene("凶算 自伤补牌并重置", [han, hand(lijue, dodge), wei, shu, wu],
		2, { hp: 3, handNames: ["shan", "shan", "shan"], awakened: [], skills: { gz_hj_xiongsuan: 1, gz_hj_xiongsuan_reset: 1 } },
		turn, { deck: [dodge, dodge, dodge, ...deck] }),
	scene("凶算 双方残血不发动", [han, hand(weak(lijue), dodge), weak(zuoci), wei, shu], 2, { hp: 1, hand: [dodge] }),
	scene("调度 不移走残血友军八卦", [han, lvfan, equip(weak(wu), armor), wei, shu],
		3, { equip: [armor] }, { ...turn, phases: ["phaseZhunbei", "phaseUse"] }),
	scene("调度 白银离装回血", [han, lvfan, equip(weak(wu), "baiyin:club"), wei, shu],
		3, { hp: 2, equip: [] }, { type: "phaseZhunbei", player: 2 }),
	scene("调度 同人两件仅摸一次", [han, hand(wu, armor, weapon), lvfan, wei, shu],
		2, { handNames: ["sha"], equip: [armor, weapon], skills: { gz_hj_diaodu_draw: 1 } }, sequence(play("bagua", 2), play("qinglong", 2))),
	scene("焚心 保留心疾", [qun, savedByVice, wu, shu, weak(otherWei)],
		2, { hp: 1, maxHp: 2, vice: pair.main, skills: { gz_han_fenxin: 0 } },
		sequence({ ...hit, target: 5 }, { ...hit, player: 3, target: 2 }), { characterPool: ["gz_simayi", "gz_caocao"] }),
	scene("智愚 空手不逼友军弃桃", [han, hand(wei, peach), xunyou, shu, wu], 2, { hand: [peach] }, hit),
	scene("智愚 对敌人仍摸牌弃牌", [han, hand(wu, peach), xunyou, shu, wei], 2, { hand: [] }, hit),
	scene("奇策 救援压力留桃", [han, hand(xunyou, peach), weak(wei), shu, wu], 2, { hand: [peach] }, phase, { inpile: true }),
	scene("奇策 没有救援压力可转化", [han, hand(xunyou, peach), wei, shu, wu],
		2, { handNames: ["shan", "shan"], skills: { gz_qice_change: 1 } }, phase, { inpile: true, deck: [dodge, dodge, ...deck] }),
	scene("印火攻 单一花色不移将", [han, hand(lijue, dodge, dodge, dodge, dodge, dodge), hand(weak(wei), slash), shu, wu],
		2, { vice: lijue.vice }),
	scene("印火攻 可被公开印无懈阻止", [han, fire, hand(weak(otherWei), dodge), shu, wu], 2, { vice: lijue.vice }),
	scene("印火攻 四花色可复制击杀", [han, fire, hand(weak(wei), dodge), hand(weak(shu), slash), wu],
		4, { inGame: false, skills: { gz_hj_naoxi: 1 } }),
	scene("挽危 替明友承担一次拆牌", [han, hand(wu, remove, remove), hand(wei, peach, dodge), protect, shu],
		4, { hand: [peach, dodge], skills: { gz_hj_wanwei: 1 } }, twoRemovals),
	scene("挽危 本人同回合也只能一次", [han, hand(wu, remove, remove), protect, hand(wei, peach, dodge), shu],
		3, { skills: { gz_hj_wanwei: 1 } }, twoRemovals),
	scene("挽危 顺手实际获得替代牌", [han, hand(wu, "shunshou:spade"), hand(weak(wei), peach), hand(bian, dodge), shu],
		2, { hand: [dodge], skills: { gz_hj_wanwei: 1 } }, play("shunshou")),
	scene("挽危 同势力来拆不触发", [han, hand(wei, remove), protect, shu, wu],
		3, { skills: { gz_hj_wanwei_cost: 0 } }, play("guohe")),
	scene("挽危 直接获得改从卞夫人拿牌", [han, wu, hand(weak(wei), peach), hand(bian, dodge), shu],
		2, { hand: [dodge], skills: { gz_hj_wanwei: 1 } }, { type: "gainFrom", player: 2, target: 3, card: "tao" }),
	scene("挽危 直接弃置由卞夫人承担", [han, wu, hand(weak(wei), peach), hand(bian, dodge), shu],
		4, { hand: [], discard: [dodge] }, { type: "discardFrom", player: 2, target: 3, card: "tao" }),
	scene("挽危 队友暗牌改成杀仍保护", [han, wu, hand(weak(wei), slash), hand(bian, dodge), shu],
		3, { hand: [slash], skills: { gz_hj_wanwei: 1 } }, { type: "discardFrom", player: 2, target: 3, card: "sha" }),
	scene("挽危 不代未明势力角色失牌", [han, wu, hand({ ...wei, identity: "unknown", hidden: ["main", "vice"], shown: 0 }, peach), protect, shu],
		3, { hand: [], skills: { gz_hj_wanwei_cost: 0 } }, { type: "discardFrom", player: 2, target: 3, card: "tao" }),
	scene("挽危 跨回合恢复次数", [han, wu, hand(weak(wei), peach), hand(bian, dodge, dodge), shu],
		3, { hand: [peach], skills: { gz_hj_wanwei: 2 } }, sequence(
			{ type: "discardFrom", target: 3, card: "tao" }, { ...turn, phases: ["phaseJieshu"] },
			{ type: "discardFrom", target: 3, card: "tao" })),
	scene("调度 同回合不同角色分别摸牌", [han, hand(wu, armor), hand(lvfan, weapon), wei, shu],
		3, { handNames: ["tao"], skills: { gz_hj_diaodu_draw: 2 } }, sequence(play("bagua", 2), { ...play("qinglong", 3), player: 3 })),
	scene("调度 跨回合重置首次装备", [han, hand(wu, armor, weapon), lvfan, wei, shu],
		2, { handNames: ["sha", "tao"], skills: { gz_hj_diaodu_draw: 2 } },
		sequence(play("bagua", 2), { ...turn, phases: ["phaseJieshu"] }, play("qinglong", 2))),
	scene("心疾 关闭统领两杀后仍存活", [qun, hand(attacker, slash, slash), shu, weak(pair), wu],
		4, { hp: 1, maxHp: 1, inGame: true }, phase, { commanders: false }),
	scene("化形 四档颜良文丑不换三档曹操", [han, { ...zuoci, vice: "gz_yanwen" }, wei, shu, wu],
		2, { vice: "gz_yanwen", skills: { gz_hj_huaxing: 1 } }, phase, { characterPool: ["gz_caocao"] }),
	scene("化形 有明显升级时更换弱副将", [han, { ...zuoci, vice: "gz_panfeng" }, wei, shu, wu],
		2, { vice: "gz_huatuo" }, phase, { characterPool: ["gz_huatuo"] }),
	scene("凶算 分壁郭汜同样可重置", [han, hand({ ...lijue, main: "gz_guosi" }, dodge), wei, shu, wu],
		2, { hp: 3, awakened: [], skills: { gz_hj_xiongsuan: 1 } }, turn, { deck: [dodge, dodge, dodge, ...deck] }),
];
