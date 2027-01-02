const seat = (main, vice) => ({ main: "gz_" + main, vice: "gz_" + vice });
const dark = { identity: "unknown", hidden: ["main", "vice"], shown: 0, hp: 3 };
const shu = seat("zhangfei", "weiyan");
const wu = seat("sunjian", "lvmeng");
const armor = "bagua:spade";
const horse = "chitu:heart";
const peach = "tao:heart";

// The first recipient can make the next one the third Shu. Changing only
// that recipient's faction instead leaves two Shu level with two Wei.
function edict(name, first, third, expect, table = "normal") {
	const eighth = table === "unseen-wu" ? seat("sunquan", "zhouyu") : seat("huangzhong", "pangtong");
	return {
		name: "hanjin-deck 敕令 亮将局势 " + name, seed: 521, bots: "all", decisions: [],
		hanjin: true, inpile: true, commanders: false,
		players: [
			{ ...seat("zhangliao", "xuzhu"), hand: ["chiling:club:3"] },
			{ ...first, ...dark, hand: ["sha:club", "sha:spade"] },
			{ ...seat("machao", "zhaoyun"), ...dark, ...third },
			...(table === "early" ? [] : [
				seat("caoren", "xiahouyuan"), seat("liubei", "guanyu"),
				seat("lvbu", "pangde"), seat("han_liubian", "han_liuxie"),
				table === "standoff" ? seat("jiaxu", "zhangjiao") : { ...eighth, ...dark },
			]),
		],
		deck: ["shan:diamond", "sha:club", "tao:heart", "shan:heart"],
		action: { type: "edictReveal", player: 1, probeIndex: table === "normal" }, expectPlayer: 3, expect,
		expectSeats: { 2: {
			identity: first === shu ? "shu" : "wu", hp: 3, hand: ["sha:club", "sha:spade", "shan:diamond"],
			...(first === shu && { hidden: ["main"] }),
		} },
	};
}

export const scenarios = [
	edict("场上仅魏一人，前后席均亮一槽摸牌", wu, { equip: [horse] },
		{ identity: "shu", hidden: ["main"], hp: 3, equip: [horse], hand: ["sha:club"] }, "early"),
	edict("前席藏张飞亮魏延，后席避免独大弃低价马", shu, { equip: [armor, horse] },
		{ identity: "unknown", hp: 3, equip: [armor], hand: [] }),
	edict("前席亮吴，后席亮赵云摸牌并保留装备", wu, { equip: [armor, horse] },
		{ identity: "shu", hidden: ["main"], hp: 3, equip: [armor, horse], hand: ["sha:club"] }),
	...["shu", "wu"].map(group => edict("未查八号暗" + (group === "shu" ? "蜀" : "吴") + "，三号均亮赵云", wu,
		{ equip: [horse] }, { identity: "shu", hidden: ["main"], hp: 3, equip: [horse], hand: ["sha:club"] }, "unseen-" + group)),
	edict("魏群各二，蜀保暗避免三方并列", wu, { equip: [horse] },
		{ identity: "unknown", hp: 3, equip: [], hand: [] }, "standoff"),
	edict("健康有桃可承受掉血保暗", shu, { hand: [peach] },
		{ identity: "unknown", hp: 2, hand: [peach] }),
	edict("同局无桃，亮将保血", shu, { hand: ["shan:heart"] },
		{ identity: "shu", hp: 3, hand: ["sha:club", "shan:heart"] }),
	edict("一血有桃也优先安全亮摸", shu, { hp: 1, hand: [peach] },
		{ identity: "shu", hp: 1, hand: [peach, "sha:club"] }),
	edict("禁亮且无装备，只有失去体力合法", shu, { skills: ["fakexibing_nomingzhi"] },
		{ identity: "unknown", hp: 2, hand: [] }),
];

export async function verify(viewed) {
	const { game, get, _status } = await import("noname");
	const [source, first, third] = game.players;
	_status.initshown = true;
	for (const p of game.players.filter(p => p.isUnseen())) {
		// As in AI-08, move the two concealed generals' skills off the active list.
		for (const name of [p.name1, p.name2]) {
			for (const skill of get.character(name, 3)) {
				p.skills.remove(skill);
				p.hiddenSkills.add(skill);
				p.addSkillTrigger(skill, true);
			}
		}
		p.group = p.name = p.sex = "unknown";
	}
	// Seat 3 privately knows another Shu. They are still absent from the public count.
	const eighth = game.players[7];
	if (viewed) {
		get.guozhanRecordView(third, eighth, [eighth.name1], false);
		if (get.guozhanKnownGroup(third, eighth) !== "shu" || get.guozhanKnownGroup(first, eighth) !== "unknown"
			|| get.guozhanView(eighth, third).some(Boolean)) throw Error("查将信息边界错误");
	}
	const calls = [];
	get.guozhanRecordReveal = (actor, result) => {
		if (result.fallback) throw Error(result.fallback);
		calls.push([actor.getSeatNum(), first.identity, result.slot]);
	};
	const edict = source.getCards("h", "chiling")[0];
	await source.useCard(edict, game.players.filter(p => source.canUse(edict, p)));
	if (calls[0]?.[0] !== 2 || calls[0][1] !== "unknown" ||
		(!third.hasSkillTag("nomingzhi") && (calls[1]?.[0] !== 3 || calls[1][1] !== first.identity))) {
		throw Error("敕令未按当前公开局势逐席评分 " + JSON.stringify(calls));
	}
	if (get.guozhanKnownGroup(source, third) !== third.identity) throw Error("旁观者获得了私有情报");
}
