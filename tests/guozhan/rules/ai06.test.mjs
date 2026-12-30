// Four seats in order. Only listed cards/equipment, no extra healers, armor,
// responses or redirects. All single-target attacks are between adjacent seats.
const wei = { main: "gz_zhangliao", vice: "gz_xuzhu", identity: "wei" };
const shu = { main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" };
const wu = { main: "gz_sunquan", vice: "gz_lvmeng", identity: "wu" };
const han = { main: "gz_han_fuwan", vice: "gz_han_dongcheng", identity: "han" };
const jin = { main: "gz_hanjin_jin_wangjun", vice: "gz_hanjin_jin_shibao", identity: "jin" };
const darkWei = { main: "gz_caoren", vice: "gz_xiahouyuan" };
const dark = (pair, hand) => ({ ...pair, identity: "unknown", hidden: ["main", "vice"], shown: 0, hand });

function probe(card, name, players, expect, hanjin = false) {
	return {
		name: "AI-06-" + card + " " + name, players, hanjin, seed: 521, bots: "all", decisions: [],
		deck: ["sha:spade", "shan:club", "tao:heart", "sha:club", "shan:heart"],
		action: { type: "identityProbe", player: 1, card }, expect,
	};
}

export const scenarios = [
	probe("1", "两次濒死救魏不公开身份", [dark(darkWei, ["tao:heart", "tao:diamond"]), { ...wei, hp: 1 }, wu, shu],
		{ identity: "unknown", hand: [], useTargets: [["tao", 2], ["tao", 2]] }),
	probe("2", "连弩两杀按来源计分", [{ ...dark(wu, ["sha:spade", "sha:club"]), equip: ["zhuge:club"] }, wei, han, shu],
		{ hand: [], useTargets: [["sha", 2], ["sha", 2]] }),
	probe("3a", "南蛮波及多人", [dark(wu, ["nanman:spade"]), wei, han, shu], { hand: [] }),
	probe("3b", "被迫杀队友", [dark(darkWei, ["sha:spade"]), wei, wu, shu], { hand: [], useTargets: [["sha", 2]] }),
	probe("3c", "过河拆敌方唯一的乐", [dark(wu, ["guohe:club"]), { ...wei, judge: ["lebu:heart"] }, han, shu], { hand: [] }),
	probe("4", "两名暗将夹击最大势力", [dark(wu, ["sha:club"]), wei, dark(shu, ["sha:spade"]), { ...darkWei, identity: "wei" }], { hand: [] }),
	probe("5", "汉晋应变实战开放势力与衰减", [dark(wu, ["sha:club", "sha:spade"]), han, shu, jin], { hand: [] }, true),
	probe("6", "查看主将仅本人知情，换将失效", [dark(darkWei, []), wei, wu, shu], { identity: "unknown", main: "gz_zhanghe" }),
	probe("6b", "知己知彼查看主将", [dark(darkWei, ["shan:diamond"]), { ...wei, hand: ["zhibi:spade"] }, wu, shu], { identity: "unknown" }),
	{
		...probe("6c", "看手牌不提供势力", [dark(darkWei, ["shan:diamond"]), { ...wei, hand: ["zhibi:spade"] }, wu, shu], { identity: "unknown" }),
		bots: false, decisions: [0, 0].map(result => ({ type: "chooseControl", skill: "zhibi", player: 2, result })),
	},
	probe("6d", "双势力主将不猜副将", [dark({ main: "gz_bc_luzhi", vice: "gz_caoren" }, []), wei, wu, jin], { identity: "unknown" }, true),
	probe("6f", "勇进不搬已查看的暗队友装备", [
		{ ...dark(wu, []), equip: ["dilu:club"] },
		{ main: "gz_xusheng", vice: "gz_lingtong", identity: "wu" }, wei, shu,
	], { identity: "unknown", equip: ["dilu:club"] }),
	probe("6g", "观星给已查看的暗队友保留好牌", [
		{ main: "gz_zhugeliang", vice: "gz_huangyueying", identity: "shu" }, dark(shu, []), wu, wei,
	], { identity: "shu" }),
	probe("6e", "两席残局保留敌对", [dark(darkWei, []), wu], { identity: "unknown" }),
];

export async function assertIdentity(which) {
	const { game, get, lib, _status } = await import("noname");
	const [a, b, c, d] = game.players;
	const check = (ok, message) => { if (!ok) throw Error("AI-06-" + which + " " + message); };
	const read = (viewer = c, actor = a) => get.guozhanBelief(viewer, actor);
	const play = async (player, name, target) => {
		const card = player.getCards("h", name)[0];
		check(card && player.canUse(card, target), "不可使用 " + name);
		await player.useCard(card, target);
	};
	_status.guozhanActiveFactions = which === "5" ? ["han", "shu", "wu", "jin"] : ["wei", "shu", "wu", "han"];
	if (which === "6f" || which === "6g") {
		const [viewer, target] = which === "6f" ? [b, a] : [a, b];
		if (which === "6f") check(lib.skill.yongjin.planMoves(viewer).length === 1, "未查看时应能移装");
		viewer.viewCharacter(target, 0);
		await get.event().next.find(event => event.name === "viewCharacter");
		check(!viewer.isFriendOf(target) && get.guozhanLikelyAlly(viewer, target), "私人情报与规则混淆");
		if (which === "6f") check(!lib.skill.yongjin.planMoves(viewer).length, "移走了暗队友的马");
		else {
			const cards = ["tao", "tao", "sha", "tao"].map(name => game.createCard2(name, "heart", 7));
			const decision = game.createEvent("identityGuanxing");
			decision.player = viewer;
			decision.setContent(async () => {
				const [top] = lib.skill.gz_guanxing.arrange([[null, cards]]);
				check(top[2]?.name === "tao", "把已知队友当成敌方下家");
			});
			await decision;
		}
		return;
	}
	if (which === "6e") {
		check(get.rawAttitude(b, a) === -5, "残局态度");
		return;
	}
	if (which === "6d") _status.guozhanActiveFactions = ["wei", "shu", "wu", "jin"];
	const prior = read();
	check(prior.group === "unknown" && prior.confidence === 0.25, "先验错误");
	if (which === "1") {
		await b.loseHp();
		const first = read();
		check(first.probabilities.wei > 0.25 && first.group === "unknown" && b.hp === 1, "首次救援");
		await b.loseHp();
		const second = read();
		check(second.probabilities.wei > first.probabilities.wei && second.confidence < 1 && !second.known, "重复救援");
		check(!b.isFriendOf(a) && get.rawAttitude(b, a) < 5, "猜测变成队友");
	} else if (which === "2") {
		const hp = b.hp;
		await play(a, "sha", b);
		const first = read().probabilities.wei;
		check(b.hp === hp - 1 && first > 0.10 && first < 0.12, "首杀重复计分 " + first);
		await play(a, "sha", b);
		check(b.hp === hp - 2 && read().probabilities.wei < first, "第二杀未独立结算");
	} else if (which === "3a") {
		const hp = b.hp;
		await a.useCard(a.getCards("h")[0], [b, c, d]);
		const p = read().probabilities.wei;
		check(b.hp === hp - 1 && p > 0.2 && p < 0.25, "群攻权重 " + p);
	} else if (which === "3b") {
		const hp = b.hp;
		const prompt = a.chooseToUse({ name: "sha" }, b, -1, true);
		prompt.set("filterTarget", (_card, _player, t) => t === b).set("targetRequired", true);
		await prompt;
		check(b.hp === hp - 1 && read().probabilities.wei === 0.25, "强制出杀");
	} else if (which === "3c") {
		await play(a, "guohe", b);
		check(!b.countCards("j") && read().probabilities.wei > 0.25, "解除负面判定");
	} else if (which === "4") {
		await play(a, "sha", b);
		await play(c, "sha", b);
		for (const actor of [a, c]) {
			const estimate = read(d, actor);
			check(estimate.group === "unknown" && estimate.probabilities.wei < 0.25, "临时合作");
		}
		check(get.guozhanPublicGroup(a, c) === "unknown" && get.rawAttitude(a, c) <= 0, "共同目标误认");
	} else if (which === "5") {
		await play(a, "sha", b);
		game.phaseNumber++;
		await play(a, "sha", d);
		const p = read().probabilities;
		check(p.han > p.jin && p.han < p.shu && !("wei" in p), "汉晋时序或开放范围");
		game.phaseNumber += 80;
		check(Math.abs(read().probabilities.jin - 0.25) < 0.001, "旧证据未衰减");
	} else {
		const stable = () => {
			const att = get.rawAttitude(c, a);
			const engine = get.attitude(c, a);
			for (let i = 0; i < 20; i++) check(get.rawAttitude(c, a) === att && get.attitude(c, a) === engine, "态度波动");
			return att;
		};
		const before = stable();
		if (which === "6" || which === "6d") {
			// viewCharacter queues the event without returning it.
			b.viewCharacter(a, 0);
			await get.event().next.find(event => event.name === "viewCharacter");
		} else await play(b, "zhibi", a);
		if (which === "6c" || which === "6d") {
			check(b.storage.zhibi.includes(a) && !read(b).known && stable() === before, "不完整情报");
			return;
		}
		check(read(b).known && get.guozhanPublicGroup(b, a) === "wei" && get.rawAttitude(b, a) > 0, "私人情报");
		check(!read().known && stable() === before && !b.isFriendOf(a), "泄露私人情报");
		if (which === "6") {
			a.reinit(a.name1, "gz_zhanghe", false);
			check(!read(b).known && get.guozhanPublicGroup(b, a) === "unknown", "换将后仍知情");
		}
	}
}
