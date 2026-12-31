const seat = (identity, main, vice) => ({ identity, main: "gz_" + main, vice: "gz_" + vice, shown: 1 });
const wei = seat("wei", "zhangliao", "xuzhu");
const wu = seat("wu", "sunjian", "lvmeng");
const shu = seat("shu", "weiyan", "huangzhong");
const pair = seat("shu", "guanyu", "zhangfei");
const rescue = seat("han", "han_wangyun", "bc_liushi");
const ally = seat("han", "han_hejin", "han_dongcheng");
const core = seat("shu", "liubei", "mifuren");
const plain = seat("shu", "liubei", "weiyan");
const deck = ["sha:club:6", "shan:diamond:7", "shan:heart:8", "sha:spade:7", "shan:heart:10", "sha:club:8"];
function scene(id, label, self, others = [wei, wu], hidden = ["main", "vice"]) {
	const first = { ...self, hidden, ...(hidden.length === 2 && { identity: "unknown", shown: 0 }) };
	return {
		name: "AI-08-" + id + " " + label, players: [first, ...others], seed: 521, bots: "all", decisions: [],
		inpile: true, commanders: false, hanjin: self === rescue, deck,
		action: { type: "revealProbe", player: 1, card: id }, expect: { main: self.main },
	};
}

export const scenarios = [
	scene("1", "刘氏躬亲救同伴，只亮副将", rescue, [{ ...ally, hp: 1 }, wei, wu]),
	scene("2", "主将已亮，副将闺秀摸二", core, [wei, wu], ["vice"]),
	scene("3", "关张双亮只取一次珠联", pair, [shu, wei, wu]),
	scene("4", "魏方领先，刘备一血空手无奖不亮", { ...plain, hp: 1 }, [wei, seat("wei", "caopi", "dianwei"), wu]),
	scene("5", "蜀已占半数，不抢亮变野", plain, [pair, seat("shu", "zhaoyun", "machao"), wei]),
	scene("6a", "雍仪禁副将，首亮只亮主", core, [wei, wu].map(s => ({ ...s, identity: "unknown", hidden: ["main", "vice"], shown: 0 }))),
	scene("6b", "强制双亮不经自主评分", plain),
	scene("6c", "刘氏拒绝为敌方发动躬亲", rescue),
	scene("7", "王平将略优先亮有闺秀的副将", core, [seat("shu", "wangping", "zhaoyun"), wei, wu]),
	scene("8", "后期无奖励不再空等", plain),
	{ ...scene("9", "玩家只选主将时尊重输入", core), bots: true,
		decisions: [{ type: "chooseControl", player: 1, skill: "_mingzhi1", result: 1 }] },
	scene("10", "祸水禁亮阻断轮初和可选明置", core, [seat("qun", "zoushi", "jiaxu"), wei]),
	scene("11", "孟达禁魏，按蜀声明", seat("shu", "liubei", "mengda"), [shu, wu, ally]),
	scene("12", "敕令保命且只亮糜夫人", { ...core, hp: 1 }),
	{ ...scene("13", "响应罗宪孑守，副将闺秀与同伴各摸牌", core,
		[seat("shu", "jiangwei", "bc_luoxian"), { ...wei, hand: ["sha:club:5"] }, wu]), hanjin: true },
	scene("14", "张让滔乱保留暗槽，优先可用锦囊", seat("han", "han_zhangrang", "han_hejin"), [{ ...wei, hp: 2 }, wu]),
	scene("15", "出牌阶段亮锁定技闺秀", core, [wei, wu], ["vice"]),
	scene("16", "姜维阵法召唤优先亮闺秀", core, [seat("shu", "jiangwei", "zhaoyun"), wei, wu]),
	scene("17", "首亮、珠联、换将和已领奖励", pair),
	scene("18", "同一公开场面更换对手暗将不改判", plain, [{ ...wei, hidden: ["vice"] }, wu]),
	{ ...scene("19", "郭汜马腾可取消亮将，再单独明置马腾", seat("qun", "guosi", "mateng")), bots: true,
		decisions: [
			{ type: "chooseControl", player: 1, skill: "_mingzhisuodingji", result: 1 },
			{ type: "chooseControl", player: 1, skill: "_mingzhisuodingji", result: 0 },
		] },
];

export async function assertReveal(id) {
	const { game, get, lib, _status } = await import("noname");
	const [p, other] = game.players;
	const check = (ok, why) => { if (!ok) throw Error(id + " " + why + " " + JSON.stringify([p.isUnseen(0), p.isUnseen(1), p.identity, p.countCards("h")])); };
	// initPlayer applies the CSS, but normal draft also moves skills to hidden triggers.
	for (const slot of [0, 1]) {
		if (!p.isUnseen(slot)) continue;
		for (const skill of get.character(p["name" + (slot + 1)], 3)) {
			p.skills.remove(skill);
			p.hiddenSkills.add(skill);
			p.addSkillTrigger(skill, true);
		}
	}
	if (p.isUnseen()) p.group = p.name = p.sex = "unknown";
	if (id === "1" || id === "6c") {
		_status.guozhanPoolSettings = { factions: { jin: true }, hanjinAdaptation: true };
		p.trueIdentity = "han";
	}
	_status.initshown = id !== "6a";
	p.phaseNumber = id === "8" ? 6 : 1;
	game.roundNumber = p.phaseNumber;
	const start = () => {
		const trigger = game.createEvent("trigger", false);
		trigger.player = p;
		trigger.skill = "_mingzhi1";
		trigger._trigger = { name: "phase", player: p };
		trigger.setContent(lib.skill._mingzhi1.content);
		return trigger;
	};
	const calls = [];
	get.guozhanRecordReveal = (_actor, result) => calls.push(result);
	if (id === "10") {
		_status.currentPhase = other;
		check(!lib.skill._mingzhi1.filter({}, p), "轮初禁令");
		check(get.guozhanReveal(p, [-1, 0, 1, 2], { benefit: 100 }).slot === -1, "全局禁令");
	} else if (id === "11") {
		_status.guozhanActiveFactions = ["shu", "wu", "han", "qun"];
		p.trueIdentity = "shu";
		p.phaseNumber = 5;
		await start();
		check(p.identity === "shu", "双势力声明");
	} else if (id === "12") {
		await other.useCard({ name: "chiling", isCard: true }, p);
		check(p.hp === 1 && p.isUnseen(0) && !p.isUnseen(1) && p.countCards("h") === 3, "敕令");
	} else if (id === "13") {
		_status.guozhanPoolSettings = { factions: { jin: true }, hanjinAdaptation: true };
		const source = game.players[2];
		await lib.skill.gz_bc_jieshou.content({}, { player: source }, other);
		check(p.isUnseen(0) && !p.isUnseen(1) && other.countCards("h") === 1 && !source.countCards("h"), "孑守");
	} else if (id === "14") {
		await start();
		check(p.isUnseen(0), "未保留滔乱");
		const parent = game.createEvent("chooseToUse", false);
		parent.type = "phase";
		parent.player = p;
		parent.filterCard = card => ["taoyuan", "wuzhong"].includes(card.name) && p.hasUseTarget(card);
		parent.setContent(async () => {
			const skill = lib.skill.gz_han_taoluan.chooseButton;
			const dialog = skill.dialog(parent, p);
			check(dialog.buttons.length === 2, "滔乱候选");
			const result = await p.chooseButton(dialog).set("ai", skill.check).forResult();
			check(result.links?.[0]?.[2] === "wuzhong", "滔乱虚拟牌");
		});
		await parent;
	} else if (id === "15" || id === "16") {
		const skill = id === "15" ? "_mingzhisuodingji" : "_zhenfazhaohuan";
		const actor = id === "15" ? p : other;
		check(lib.skill[skill].filter({}, actor), "无合法机会");
		if (id === "15") check(lib.skill[skill].ai.result.player(p) > 0, "拒绝出牌阶段亮将");
		await actor.useSkill(skill);
		check(p.isUnseen(0) === (id === "16") && !p.isUnseen(1), "未亮闺秀");
	} else if (id === "17") {
		const decide = () => get.guozhanReveal(p, [-1, 0, 1, 2], { random: () => 0 }).slot;
		p._mingzhied = true;
		check(decide() === -1, "无奖励");
		_status.initshown = false;
		check([0, 1].includes(decide()), "不应为首亮双亮");
		p._mingzhied = false;
		check(decide() === 2, "未计珠联");
		p.viceChanged = true;
		check(decide() === -1, "换将后虚计奖励");
		p.viceChanged = false;
		p._mingzhied = _status.initshown = true;
		check(decide() === -1, "重计已领奖励");
	} else if (id === "18") {
		const decide = () => get.guozhanReveal(p, [-1, 0, 1, 2], { benefit: 4, random: () => 0 });
		const before = decide();
		other.reinit(other.name2, "gz_guojia", false);
		check(before.slot >= 0 && JSON.stringify(decide()) === JSON.stringify(before), "暗将泄漏");
	} else if (id === "19") {
		const skill = "_mingzhisuodingji";
		check(lib.skill[skill].filter({}, p) && get.guozhanLockedRevealSlots(p).join() === "1", "仅带马术的副将可亮");
		await p.useSkill(skill);
		check(p.isUnseen() && p.identity === "unknown" && lib.skill[skill].filter({}, p), "取消后保持暗置且仍可亮");
		await p.useSkill(skill);
		check(p.isUnseen(0) && !p.isUnseen(1) && !lib.skill[skill].filter({}, p), "仅明置马腾");
	} else if (id === "1" || id === "6c") {
		await other.loseHp(other.hp);
		check(window.trace.some(e => e.skill === "_mingzhi2" || e.event === "_mingzhi2"), "未触发隐藏技能");
		check(id === "1" ? p.isUnseen(0) && !p.isUnseen(1) && other.hp === 1 : p.isUnseen() && other.isDead(), "躬亲");
	} else if (id === "6b") {
		await p.showCharacter(2, false, true);
		check(!p.isUnseen(2), "强制");
	} else if (id === "7") {
		await lib.skill.gz_hj_jianglue.content({}, {}, other);
		check(p.isUnseen(0) && !p.isUnseen(1) && p.countCards("h") >= 2, "将略");
	} else {
		if (id === "6a") {
			p.addSkill("gz_bc_yongyi_hide");
			p.markAuto("gz_bc_yongyi_hide", [p.name2]);
		}
		await start();
		if (id === "2") check(!p.isUnseen(2) && p.countCards("h") === 2, "闺秀");
		if (id === "3") {
			check(!p.isUnseen(2) && p.countMark("zhulianbihe_mark") === 1, "珠联");
			p.removeMark("zhulianbihe_mark", 1);
			await p.hideCharacter(1);
			await p.showCharacter(1, false, true);
			check(!p.hasMark("zhulianbihe_mark"), "重复奖励");
		}
		if (id === "4" || id === "5") check(p.isUnseen(), "无效暴露");
		if (id === "6a") check(!p.isUnseen(0) && p.isUnseen(1) && p.countMark("xianqu_mark") === 1, "禁亮与先驱");
		if (id === "9") check(!p.isUnseen(0) && p.isUnseen(1), "玩家选择");
		if (id === "8") check(!p.isUnseen(), "空等");
	}
	if (["6b", "6c", "9", "19"].includes(id)) check(!calls.length, "不应评分");
	else check(calls.length && !calls.some(c => c.fallback), "未走策略或回退 " + JSON.stringify(calls));
}
