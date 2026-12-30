const key = name => "gz_hanjin_jin_" + name;
const jin = (name, hand = [], extra = {}) => ({
	main: key(name), vice: key("zhanghuyuechen"), identity: "jin", hand, hp: 4, maxHp: 4, ...extra,
});
const enemy = (hand = []) => ({ main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", hp: 4, maxHp: 4, hand });
const decision = (player, skill, type, result) => ({ player, skill, type, result });
const yes = name => decision(1, key(name), "chooseBool", true);
const pick = (index = 0) => decision(1, key("yishi"), "chooseButton", [index]);
const batch = { type: "discardBatch", player: 2, plays: [{ player: 2, card: "tao" }, { player: 3, card: "sha" }] };
const setup = [
	{ type: "link", player: 2 },
	{ type: "phaseUse", player: 1 },
];
const activate = [
	decision(1, "phaseUse", "chooseToUse", { skill: key("keqing"), cards: [], target: 2 }),
	decision(1, "phaseUse", "chooseToUse", false),
];
const use = { type: "useCard", player: 2, card: "sha", target: 1 };
const miss = decision(1, "sha", "chooseToUse", false);
const penalty = decision(2, key("keqing_discard"), "chooseToDiscard", [0]);

function scene(label, players, plays, decisions, expect, expectSeats = {}, hanjin = false) {
	return {
		name: "晋时机 " + label, hanjin, seed: 174, players, decisions, expect, expectSeats, expectPlayer: 1,
		action: { type: "sequence", player: 1, plays },
		deck: ["sha:heart", "shan:diamond", "tao:heart", "jiu:club", "sha:spade"],
	};
}

export const scenarios = [
	scene("通法：残躯和富甲都不满足时只选改雷，不能再追加目标", [
		jin("wangjun", ["sha:spade:10::yingbian_add", "tao:diamond"], { vice: key("jiachong") }),
		enemy(["tao:club"]), { main: "gz_xiahoudun", vice: "gz_zhangliao", identity: "wei", hand: ["tao:heart"] },
	], [{ type: "useCard", card: "sha", target: 2 }], [
		decision(1, key("tongfa"), "chooseToDiscard", [0]), decision(1, key("tongfa"), "chooseControl", 1),
		{ ...miss, player: 2 }, decision(1, key("chengliu_link"), "chooseTarget", [2]),
	], { hand: [], useTargets: [["sha", 2]] }, { 2: { hp: 3, linked: true }, 3: { hp: 4 } }, true),
	scene("乘流：原牌残躯未满足，富甲不会让原杀追加目标", [
		jin("wangjun", ["sha:spade:10::yingbian_add", "tao:heart"]), enemy(["tao:club"]),
		{ main: "gz_xiahoudun", vice: "gz_zhangliao", identity: "wei" },
	], [{ type: "useCard", card: "sha", target: 2 }],
		[{ ...miss, player: 2 }, decision(1, key("chengliu_link"), "chooseTarget", [2])],
		{ useTargets: [["sha", 2]] }, { 2: { hp: 3, linked: true }, 3: { hp: 4 } }, true),
	scene("扼绝：失去伤逝后交换主将，失技随将牌移动", [jin("zhangchunhua"), jin("simayan", [], { vice: key("jiachong") })],
		[{ type: "damage", target: 2 }, { type: "swapGenerals", target: 2, slots: [0, 0] }],
		[yes("ejue"), decision(1, key("ejue"), "chooseControl", 0)],
		{ hasSkills: { [key("shangshi")]: false, [key("chuitong")]: true } },
		{ 2: { hp: 2, hasSkills: { [key("shangshi")]: false, [key("ejue")]: true } } }),
	scene("慈威：不发动不会横置装备使用者", [jin("yanghuiyu", ["shan:heart"]), enemy(["jiu:diamond", "bagua:diamond"])],
		[{ type: "useCards", player: 2, turn: 2, plays: [{ card: "jiu", target: 2 }, { card: "bagua", target: 2 }] }],
		[decision(1, key("ciwei"), "chooseToDiscard", false)], { hand: ["shan:heart"] }, { 2: { equip: ["bagua:diamond"], linked: false } }),
	scene("兴图：对手未满足应变条件仍计入用牌史", [jin("simayan"), enemy(["sha:club:4::yingbian_add", "tao:spade"])],
		[use, { type: "phaseEnd", player: 2, turn: 2 }],
		[miss, yes("xingtu"), decision(1, key("xingtu"), "chooseCardTarget", false)], { hp: 3, hand: ["sha:heart"] }, {}, true),
	scene("前驱：空巢只触发原杀的应变，追加的助战仍独立询问", [
		jin("shibao", ["sha:club:4::yingbian_add"]), enemy(), { main: "gz_xiahoudun", vice: "gz_zhangliao", identity: "wei", hand: ["tao:heart"] },
	], [{ type: "phaseZhunbei" }], [
		decision(1, key("qianqu"), "chooseToUse", { card: "sha", target: 2 }),
		decision(3, "_hanjin_jin_adaptation", "chooseCard", false),
		decision(1, "yingbian_changeTarget", "chooseTarget", false), { ...miss, skill: key("qianqu"), player: 2 },
	], { hand: ["sha:club", "sha:heart"] }, { 2: { hp: 3 }, 3: { hp: 4, hand: ["tao:heart"] } }, true),
	scene("前驱：回合角色为队友时由队友获得实际材料", [jin("shibao", ["sha:diamond"]), enemy(), jin("simayan", [], { vice: key("jiachong") })],
		[{ type: "phaseZhunbei", player: 3, turn: 3 }],
		[decision(1, key("qianqu"), "chooseToUse", { card: "sha", target: 2 }), { ...miss, skill: key("qianqu"), player: 2 }],
		{ hand: [] }, { 2: { hp: 3 }, 3: { hand: ["sha:diamond", "sha:heart"] } }),
	scene("伤逝：结束阶段开始而非回合结束时补牌", [jin("zhangchunhua", [], { hp: 2 }), enemy()],
		[{ type: "phaseJieshu", player: 2 }], [yes("shangshi")], { hand: ["sha:heart","shan:diamond"] }),
	scene("牌移动：使用装备失去最后一张该花色手牌只询问一次", [jin("simazhao", ["bagua:spade"]), enemy()],
		[{ type: "phaseUse" }], [yes("zhaoran"), decision(1, "phaseUse", "chooseToUse", { card: "bagua", target: 1 }),
			decision(1, key("open"), "chooseTarget", false), decision(1, "phaseUse", "chooseToUse", false)],
		{ hand: ["sha:heart"], equip: ["bagua:spade"] }),
	scene("宜室：同批弃牌只有一张时仅交还，不能再获得", [jin("xiahouhui"), jin("simayan", ["tao:club"], { vice: key("wenyang") })],
		[{ type: "discardFrom", player: 2, target: 2, card: "tao" }], [yes("yishi"), pick()], { hand: [] }, { 2: { hand: ["tao:club"] } }),
	scene("乘流：被闪抵消的伤害牌不能横置目标", [jin("wangjun", ["sha:heart"]), enemy(["shan:diamond", "jiu:spade"])],
		[{ type: "useCard", player: 1, card: "sha", target: 2 }], [{ ...miss, player: 2, result: { card: "shan" } }],
		{ hand: [] }, { 2: { hp: 4, linked: false } }),
	scene("乘流：富甲改雷后触发顺流，再按实际受伤角色横置", [jin("wangjun", ["sha:heart", "tao:diamond"], { vice: key("yanghu") }), enemy(["jiu:spade"])],
		[{ type: "useCard", player: 1, card: "sha", target: 2 }],
		[decision(1, key("rouke"), "chooseBool", false), { ...miss, player: 2 }, yes("shunliu"), decision(1, key("chengliu_link"), "chooseTarget", [2])],
		{ hand: ["tao:diamond"] }, { 2: { hp: 3, hand: [], linked: true } }),
	scene("柔克：首杀造成伤害后不询问横置", [jin("yanghu", ["sha:heart"]), enemy()],
		[{ type: "useCard", target: 2, card: "sha" }], [yes("rouke"), { ...miss, player: 2 }], { hand: [] }, { 2: { hp: 3, linked: false } }),
	scene("柔克：首杀被闪后才横置", [jin("yanghu", ["sha:heart"]), enemy(["shan:spade"])],
		[{ type: "useCard", target: 2, card: "sha" }], [yes("rouke"), { ...miss, player: 2, result: { card: "shan" } }, decision(1,"player_when","chooseTarget",[2])],
		{ handLimit: 5 }, { 2: { hp: 4, linked: true } }),
	scene("复礼：选牌者受到限制，获得者不受限制", [jin("zhanghua"), jin("simayan", ["bagua:diamond"], { vice: key("yanghu") })],
		[{ type: "phaseDraw", player: 2, turn: 2 }, { type: "checkCardPermission", player: 2, card: "bagua", turn: 2, allowed: false },
			{ type: "checkCardPermission", player: 1, card: "shan", turn: 2, allowed: true }],
		[decision(2, key("fuli"), "chooseBool", true), decision(2, "player_when", "chooseCard", { card: "shan" })],
		{ hand: ["shan:diamond"] }),
	scene("权变：轮到第二次相同花色使用时不再询问", [jin("simayi", ["jiu:diamond","bagua:diamond"]), enemy()],
		[{ type: "phaseUse" }], [
			decision(1, "phaseUse", "chooseToUse", { card: "jiu", target: 1 }), decision(1,key("quanbian"),"chooseBool",false),
			decision(1, "phaseUse", "chooseToUse", { card: "bagua", target: 1 }), decision(1,"phaseUse","chooseToUse",false),
		], { equip: ["bagua:diamond"], hand: [] }),
	scene("慈威：第二张牌为装备，横置使用者", [jin("yanghuiyu", ["tao:heart"]), enemy(["jiu:club", "zhuque:diamond"])],
		[{ type: "useCards", player: 2, turn: 2, plays: [{ card: "jiu", target: 2 }, { card: "zhuque", target: 2 }] }],
		[decision(1, key("ciwei"), "chooseToDiscard", [0])], { hand: [] }, { 2: { equip: ["zhuque:diamond"], linked: true } }),
	scene("前驱：伤害归本次使用，回合角色收杀并摸牌", [jin("shibao", ["sha:diamond"]), enemy()],
		[{ type: "phaseZhunbei" }],
		[decision(1, key("qianqu"), "chooseToUse", { card: "sha", target: 2 }), { ...miss, skill: key("qianqu"), player: 2 }],
		{ hand: ["sha:diamond", "sha:heart"] }, { 2: { hp: 3 } }),
	scene("前驱：未造成伤害时不回收", [jin("shibao", ["sha:diamond"]), enemy(["shan:club"])],
		[{ type: "phaseZhunbei" }],
		[decision(1, key("qianqu"), "chooseToUse", { card: "sha", target: 2 }), decision(2, "_yingbian", "chooseCard", false), { ...miss, skill: key("qianqu"), player: 2, result: { card: "shan" } }],
		{ hand: [] }, { 2: { hp: 4 } }),
	scene("乘流：原杀未应变也能横置实际受伤者", [jin("wangjun", ["sha:heart"]), enemy(["tao:heart"])],
		[{ type: "useCard", player: 1, card: "sha", target: 2 }],
		[{ ...miss, player: 2 }, decision(1, key("chengliu_link"), "chooseTarget", [2])],
		{ hand: [] }, { 2: { hp: 3, linked: true } }, true),
	scene("复礼：队友额外摸牌，展示后交给张华", [jin("zhanghua"), jin("simayan", [], { vice: key("yanghu") })],
		[{ type: "phaseDraw", player: 2, turn: 2 }],
		[decision(2, key("fuli"), "chooseBool", true), decision(2, "player_when", "chooseCard", { card: "shan" })],
		{ hand: ["shan:diamond"] }, { 2: { hand: ["sha:heart", "tao:heart"], hasSkills: { [key("fuli_ban")]: true } } }),
	scene("王元姬：明置数相同时不触发恤下", [jin("wangyuanji", ["sha:heart","jiu:club"]), enemy()],
		[{ type: "damage", target: 2 }], [], { hand: ["sha:heart","jiu:club"] }),
	scene("泰然：同回合两个出牌阶段分别记录，按次回复", [jin("simashi"), enemy()],
		[{ type: "turn", player: 1, phases: ["phaseUse", "phaseUse"] }],
		[1, 1].flatMap(() => [yes("tairan"), decision(1, key("tairan"), "chooseControl", 1),
			decision(1,"phaseUse","chooseToUse",false)]),
		{ hp: 4 }),
	scene("克清：重新发动只惩罚新目标", [jin("wangjun"), enemy(["sha:spade", "tao:heart"]),
		{ main: "gz_xuzhu", vice: "gz_zhangliao", identity: "wei", hand: ["sha:heart", "tao:diamond"] }],
		[...setup, { type: "link", player: 3 }, { type: "phaseUse" }, use, { ...use, player: 3 }],
		[...activate, decision(1, "phaseUse", "chooseToUse", { skill: key("keqing"), cards: [], target: 3 }),
			activate[1], miss, { ...penalty, player: 3 }, miss], { hp: 2 }, { 2: { hand: ["tao:heart"] }, 3: { hand: [] } }),
	scene("克清：来源死亡后停止弃牌", [jin("wangjun"), enemy(["shan:spade", "tao:heart"]),
		{ main: "gz_xuzhu", vice: "gz_zhangliao", identity: "wei" }],
		[...setup, { type: "die" }, { type: "respond", player: 1, card: "shan" }],
		activate, { inGame: false, hasSkills: { [key("keqing_discard")]: false } }, { 2: { hand: ["tao:heart"] } }),
	scene("宜室：拒绝一次后仍可发动，发动后不重复", [jin("xiahouhui"), jin("simayan", [], { vice: key("wenyang") }), enemy(["sha:club", "tao:heart", "jiu:club"])],
		["sha", "tao", "jiu"].map(card => ({ type: "discardFrom", player: 2, target: 3, card })),
		[decision(1, key("yishi"), "chooseBool", false), yes("yishi"), pick()], { discard: ["sha:club", "jiu:club"] }, { 2: { hand: ["tao:heart"] } }),
	scene("慈威：用牌前打出的闪不计入第二张，第三张装备不再触发", [
		jin("yanghuiyu", ["sha:heart", "shan:spade"]), enemy(["shan:heart", "jiu:diamond", "bagua:club", "zhuge:diamond"]),
	], [
		{ type: "respond", player: 2, card: "shan", turn: 2 },
		{ type: "useCards", player: 2, turn: 2, plays: [{ card: "jiu", target: 2 }, { card: "bagua", target: 2 }, { card: "zhuge", target: 2 }] },
	], [decision(1, key("ciwei"), "chooseToDiscard", [0])], { hand: ["shan:spade"] }, { 2: { linked: true, equip: ["bagua:club", "zhuge:diamond"] } }),
	scene("顺流：非属性伤害不触发", [jin("simayan", [], { vice: key("yanghu") }), enemy(["jiu:diamond"])],
		[{ type: "damage", target: 2 }], [], { skills: { [key("shunliu")]: 0 } }, { 2: { hp: 3, hand: ["jiu:diamond"] } }),
	scene("复礼：摸牌后选花色，回合结束解除", [jin("zhanghua", ["sha:club"]), enemy()],
		[{ type: "turn", player: 1, phases: ["phaseDraw"] }, { type: "useCard", player: 1, card: "sha", target: 2 }],
		[decision(1, key("fuli"), "chooseBool", true), decision(1, "player_when", "chooseCard", { card: "sha" }), { ...miss, player: 2 }],
		{ hand: ["sha:club", "shan:diamond", "tao:heart"], hasSkills: { [key("fuli_ban")]: false } }, { 2: { hp: 3 } }),
	scene("克清：移除主将仍对使用和打出分别生效", [jin("wangjun"), enemy(["sha:spade", "tao:heart", "shan:club", "jiu:diamond"])],
		[...setup, { type: "removeCharacter", slots: [0] }, use, { type: "respond", player: 2, card: "shan" }],
		[...activate, penalty, miss, penalty],
		{ hp: 3, hasSkills: { [key("keqing")]: false, [key("keqing_discard")]: true } }, { 2: { hand: [] } }),
	scene("克清：重置暂停再横置恢复", [jin("wangjun"), enemy(["sha:spade", "tao:heart", "shan:club", "jiu:diamond"])],
		[...setup, { type: "unlink", player: 2 }, use, { type: "link", player: 2 }, { type: "respond", player: 2, card: "shan" }],
		[...activate, miss, penalty], { hp: 3 }, { 2: { hand: ["jiu:diamond"] } }),
	scene("宜室：自己弃置自己的牌", [jin("xiahouhui", [], { equip: ["bagua:club"] }), enemy()],
		[{ type: "discardEquip" }], [yes("yishi"), pick()], { hand: ["bagua:club"], skills: { [key("yishi")]: 1 } }),
	scene("宜室：同势力弃敌牌后归操作者", [jin("xiahouhui"), jin("zhanghuyuechen", [], { vice: key("wenyang") }), enemy(["sha:club"])],
		[{ type: "discardFrom", player: 2, target: 3, card: "sha" }], [yes("yishi"), pick()], { hand: [] }, { 2: { hand: ["sha:club"] }, 3: { hand: [] } }),
	scene("宜室：敌方弃友方牌不触发", [jin("xiahouhui", ["sha:diamond"]), enemy()],
		[{ type: "discardFrom", player: 2, target: 1, card: "sha" }], [], { hand: [], discard: ["sha:diamond"], skills: { [key("yishi")]: 0 } }),
	scene("宜室：跨两人批量弃置只询问一次，先交再取", [jin("xiahouhui"), jin("wenyang", ["tao:heart"]), enemy(["sha:club"])],
		[batch], [yes("yishi"), pick(1), pick()], { hand: ["tao:heart"], skills: { [key("yishi")]: 1 } }, { 2: { hand: ["sha:club"] }, 3: { hand: [] } }),
	scene("慈威：第二张杀空巢应变追加目标，只排除新增目标", [
		jin("yanghuiyu", ["sha:heart"]), enemy(["jiu:diamond", "sha:club:4::yingbian_add"]),
		{ main: "gz_xiahoudun", vice: "gz_zhangliao", identity: "wei", hp: 4, maxHp: 4 },
	], [
		{ type: "useCard", player: 2, target: 2, card: "jiu", turn: 2 },
		{ ...use, turn: 2 },
	], [
		decision(2, "yingbian_changeTarget", "chooseTarget", [3]),
		decision(1, key("ciwei"), "chooseToDiscard", [0]),
		decision(1, key("ciwei"), "chooseTarget", [3]), miss,
	], { hp: 2, hand: [] }, { 3: { hp: 4 } }, true),
];
