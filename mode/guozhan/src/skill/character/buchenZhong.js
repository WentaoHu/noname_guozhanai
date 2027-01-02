import { plannedDiscard, discardPlan } from "./discardPlan.js";
import * as jinAI from "./jinDefianceAI.js";
import { attitudeOf, isAlly, ownCount } from "../../ai/queries.js";
import { game, get, lib, ui, _status } from "noname";
import { offerSwap, chooseSlot } from "../../generalSwap.js";
import { shouldReplaceVice } from "./bianAI.js";
import * as ai from "./buchenZhongAI.js";

const ally = (a, b) => a === b || (!!b && a.isFriendOf(b));
const damage = c => get.is.damageCard(c);
const virtual = name => ({ name, isCard: true });
const sha = () => virtual("sha");
const turn = { global: "phaseAfter" };
const trick = c => get.type2(c) === "trick";
const used = (p, k, v) => p.getStorage(k).includes(v);
function remember(p, k, v, end = turn) {
	p.addTempSkill(k, end);
	p.markAuto(k, [v]);
}
const record = { charlotte: true, onremove: true };
async function pick(p, prompt, list, forced = true, score, context) {
	if (!list.length) return;
	const choice = p
		.chooseTarget(prompt, forced, (_, p, t) => get.event().options.includes(t))
		.set("options", list);
	if (context) for (const [key, value] of Object.entries(context)) choice.set(key, value);
	if (score) choice.set("ai", score);
	const result = await choice.forResult();
	return result.targets?.[0];
}
async function select(p, prompt, options, score, context) {
	if (options.length === 1) return options[0];
	const choice = p.chooseControl(options).set("prompt", prompt);
	if (context) for (const [key, value] of Object.entries(context)) choice.set(key, value);
	if (score) choice.set("ai", score);
	return (await choice.forResult()).control;
}
const canLeave = t => t.isIn() && t !== _status.currentPhase && !_status.dying.includes(t);
function leave(t) {
	if (canLeave(t)) t.addTempSkill("diaohulishan", turn);
}
const alone = e => e.targets?.length === 1;
const hit = (p, c) => p.hasHistory("damage", e => e.card === c);
const positions = (p, hidden) =>
	[0, 1].filter(
		i =>
			p.isUnseen(i) === hidden && (!hidden || game.checkMod(p, p["name" + (i + 1)], "unchanged", "guozhanRevealEnabled", p) !== false)
	);

const line = (p, t) => game.countPlayer() >= 4 && p.inline() && (p === t || p.inline(t));
const close = (p, t) => p === t || get.distance(p, t) <= 1;
const inReach = (p, t) => game.hasPlayer(o => o !== p && o.hasSkill("gz_bc_guixin") && close(o, t));
const slot = (p, id) => [p.name1, p.name2].indexOf(id);
const gainable = (p, t) => t.countGainableCards(p, "he") > 0;
const candidates = (p, t) => game.filterPlayer(o => [t.getNext(), t.getPrevious()].includes(o) && p.canUse(sha(), o, false));
const discardClubs = () =>
	game
		.getGlobalHistory("cardMove", e => e.name === "cardsDiscard" || e.position === ui.discardPile)
		.flatMap(e => e.cards || [])
		.filter(c => get.suit(c) === "club").length;
async function save(p, t) {
	await p.draw(4);
	const { cards } = await p.chooseToDiscard("he", 4, true).set("rescueTarget", t).set("ai", card => lib.skill.gz_bc_gongqin.discardScore(card)).forResult();
	if (new Set(cards?.map(c => get.suit(c))).size === 4 && t.isIn() && t.isDying()) await p.useCard(virtual("tao"), t);
}
function route(p, t, dir) {
	const path = [];
	for (let x = p[dir](); x !== p && x !== t && !path.includes(x); x = x[dir]()) path.push(x);
	return path;
}
function pathScores(p, end) {
	return ["getNext", "getPrevious"].map(key => ai.pathValue(p, route(p, end, key)));
}
function connected(list) {
	return list.length >= 2 && list.filter(t => !list.includes(t.getPrevious())).length <= 1;
}
const groupOf = id => (lib.character[id].doubleGroup?.length ? lib.character[id].doubleGroup : [lib.character[id].group]);
async function replace(p, i, name) {
	if (!name || i < 0) return;
	const old = p["name" + (i + 1)];
	_status.characterlist.remove(name);
	if (!old.startsWith("gz_shibing")) _status.characterlist.add(old);
	await p.reinitCharacter(old, name, false);
}
async function reveal(p, t, preferred) {
	const i = await chooseSlot(p, t, "选择明置的武将", null, positions(t, true), preferred);
	if (i != null) await t.showCharacter(i, false, true);
	return i != null && !t.isUnseen(i);
}
const skills = {
	guixin: {
		global: "gz_bc_guixin_use",
		check: ai.cancelAlliance,
		trigger: { global: "useCard" },
		filter: (e, p) => e.skill === "gz_bc_guixin_use" && e.player !== p && e.targets.some(t => close(p, t)) && !e.all_excluded,
		async content(e, t, p) {
			t.all_excluded = true;
			t.targets.length = 0;
			const cards = t.cards.filterInD();
			if (cards.length) await t.player.gain(cards, "gain2");
		},
		subSkill: {
			use: {
				enable: "phaseUse",
				usable: 1,
				position: "hs",
				filterCard: { name: "sha" },
				viewAs: { name: "yuanjiao" },
				viewAsFilter: p => p.countCards("hs", "sha") && game.hasPlayer(t => inReach(p, t)),
				filterTarget: (c, p, t) => inReach(p, t) && lib.filter.filterTarget(c, p, t),
				ai: { order: 5, result: { player: 1 } },
			},
		},
	},
	dizai: {
		scoreActivation() {
			return ai.cover(get.player(), { player: get.event().scoreSource, num: get.event().scoreAmount });
		},
		zhenfa: "inline",
		direct: true,
		trigger: { global: "damageBegin4" },
		filter: (e, p) => line(p, e.player) && !p.hasSkill("gz_bc_dizai_used"),
		async content(e, t, p) {
			for (const o of game.filterPlayer(o => o !== t.player && line(p, o)).sortBySeat()) {
				if (!(await o.chooseBool("地载：是否代替" + get.translation(t.player) + "受到伤害？").set("scoreSource", t.player).set("scoreAmount", t.num).set("ai", () => lib.skill.gz_bc_dizai.scoreActivation()).forResultBool())) continue;
				p.logSkill(e.name, o);
				p.addTempSkill("gz_bc_dizai_used", turn);
				t.cancel();
				const next = o.damage(t.num, t.nature, t.source || "nosource");
				next.card = t.card;
				next.cards = t.cards;
				break;
			}
		},
		subSkill: { used: { charlotte: true } },
	},
	xuming: {
		scoreTarget(x) {
			return Math.max(...pathScores(get.player(), x));
		},
		enable: "phaseUse",
		usable: 1,
		position: "hes",
		filterCard: c => trick(c),
		viewAs: { name: "yuanjiao" },
		ai: { order: 6, result: { player: (p, x) => x ? 2 + Math.max(...pathScores(p, x)) : 2 } },
		group: "gz_bc_xuming_path",
		subSkill: {
			path: {
				trigger: { player: "useCardAfter" },
				forced: true,
				filter: e => e.skill === "gz_bc_xuming" && e.targets.length > 0,
				async content(e, t, p) {
					const o = await pick(p, "许名：选择路径终点", t.targets, true, x => lib.skill.gz_bc_xuming.scoreTarget(x));
					if (!o) return;
					const [next, previous] = pathScores(p, o);
					const dir = await select(p, "许名：沿座次选择路径", ["下家方向", "上家方向"], () => get.event().scorePrevious > get.event().scoreNext ? 1 : 0, { scorePrevious: previous, scoreNext: next });
					for (const x of route(p, o, dir === "下家方向" ? "getNext" : "getPrevious")) await x.draw();
				},
			},
		},
	},
	jingde: {
		trigger: { player: "damageBegin4" },
		forced: true,
		filter: (e, p) => [p, e.source].some(t => t && positions(t, true).length),
		async content(e, t, p) {
			const o = await pick(
				p,
				"靖德：明置一张武将牌",
				Array.from(new Set([p, t.source])).filter(x => x && positions(x, true).length)
			);
			if (!o || (await reveal(p, o))) t.num--;
		},
	},
	jusang: {
		check(t, p) {
			const rescue = t.getParent("gz_bc_jieyan", true);
			return !rescue || rescue.player !== p || rescue.getTrigger()?.target?.hp > 1;
		},
		trigger: { player: "compareCardShowBefore", target: "compareCardShowBefore" },
		async content(e, t, p) {
			t.bcMourn ??= [];
			t.bcMourn.add(p);
		},
		group: ["gz_bc_jusang_num", "gz_bc_jusang_gain"],
		subSkill: {
			num: {
				forced: true,
				silent: true,
				trigger: { player: "compare", target: "compare" },
				filter: (e, p) => e.bcMourn?.includes(p),
				async content(e, t, p) {
					t[p === t.player ? "num1" : "num2"] -= 3;
				},
			},
			gain: {
				forced: true,
				silent: true,
				trigger: { player: "chooseToCompareAfter", target: "chooseToCompareAfter" },
				filter: (e, p) => e.bcMourn?.includes(p),
				async content(e, t, p) {
					const card = p === t.player ? t.card1 : t.card2;
					if (card && ["d", "o"].includes(get.position(card, true))) await p.gain(card, "gain2");
				},
			},
		},
	},
	jieyan: {
		check: ai.intercept,
		trigger: { global: "useCardToTarget" },
		filter: (e, p) =>
			alone(e) &&
			damage(e.card) &&
			(e.target === p || e.target.hp === 1) &&
			p.canCompare(e.player) &&
			!p.hasSkill("gz_bc_jieyan_used"),
		async content(e, t, p) {
			if (await p.chooseToCompare(t.player).forResultBool()) t.getParent().excluded.add(t.target);
			else p.addTempSkill("gz_bc_jieyan_used", turn);
		},
		subSkill: { used: { charlotte: true } },
	},
	zhusai: {
		scoreControl() {
			return ai.raidAnswer(get.event().scoreSource, get.player(), get.event().scoreList);
		},
		scoreTarget(x) {
			return ai.attack(get.player(), x);
		},
		check: (t, p) => ai.allowRaid(p, t.player, candidates(p, t.player), gainable(p, t.player)),
		trigger: { source: "damageSource" },
		filter: (e, p) =>
			e.card?.name === "sha" &&
			alone(e.getParent("useCard")) &&
			e.player.isIn() &&
			(gainable(p, e.player) || candidates(p, e.player).length),
		async content(e, t, p) {
			const o = t.player,
				list = candidates(p, o);
			if (gainable(p, o) && (!list.length || (await select(o, "逐塞", ["被获得一张牌", "对邻座使用杀"], () => lib.skill.gz_bc_zhusai.scoreControl(), { scoreSource: p, scoreList: list })) === "被获得一张牌"))
				await p.gainPlayerCard(o, "he", true);
			else {
				const x = await pick(p, "逐塞：选择杀的目标", list, true, x => lib.skill.gz_bc_zhusai.scoreTarget(x));
				if (x) await p.useCard(sha(), x, false);
			}
		},
	},
	yanhang: {
		transferScore(card, x) {
			const o = get.player(), name = get.event().cardName;
		if (get.guozhanAttitudeOf(o, x) <= 0 || x.hasSkillTag("nogain")) return -1;
			const scarce = name === "shan" && ownCount(o, "shan") === 1;
			if (scarce && (o.hp <= 2 || x.countCards("h") >= o.countCards("h"))) return -1;
			return 6 + Math.max(0, 3 - x.countCards("h")) - get.value(card, o);
		},
		zhenfa: "inline",
		direct: true,
		trigger: { global: ["gainAfter", "loseAsyncAfter"] },
		filter: (e, p) =>
			game.hasPlayer(
				o =>
					line(p, o) &&
					e.getg(o)?.some(c => ["sha", "shan"].includes(get.name(c, o)) && !used(p, "gz_bc_yanhang_used", get.name(c, o)))
			),
		async content(e, t, p) {
			for (const o of game.filterPlayer(o => line(p, o)).sortBySeat()) {
				for (const name of ["sha", "shan"]) {
					if (used(p, "gz_bc_yanhang_used", name)) continue;
					const cards = t.getg(o)?.filter(c => o.getCards("h").includes(c) && get.name(c, o) === name);
					if (!cards?.length) continue;
					const recipients = game.filterPlayer(x => x !== o && line(p, x));
					if (!recipients.length) continue;
					// 获牌者决定是否转交。避免交出自己急需的最后一张闪。
					const card = (await o.chooseButton(["雁行：展示并交给同队列角色", cards])
						.set("recipients", recipients)
						.set("cardName", name)
						.set("ai", button => Math.max(...get.event().recipients.map(x => lib.skill.gz_bc_yanhang.transferScore(button.link, x)))).forResult()).links?.[0];
					if (!card) continue;
					const { targets } = await o.chooseTarget("雁行", true, (_, actor, target) => get.event().recipients.includes(target))
						.set("giftCard", card)
						.set("recipients", recipients)
						.set("cardName", name)
						.set("ai", target => lib.skill.gz_bc_yanhang.transferScore(get.event().giftCard, target)).forResult();
					const x = targets?.[0];
					if (!x) continue;
					p.logSkill(e.name, x);
					remember(p, "gz_bc_yanhang_used", name);
					await o.showCards([card]);
					await o.give(card, x);
					await o.draw();
				}
			}
		},
		subSkill: { used: { ...record } },
	},
	gongqin: {
		discardScore(card) {
			return plannedDiscard(card, () => {
				const p = get.player(), target = get.event().rescueTarget;
				return discardPlan(p, options => {
					if (target.isIn() && target.isDying() && attitudeOf(p, target) > 0 && lib.filter.cardSavable(virtual("tao"), p, target)) {
						// 每种花色只需一张。与结算相同，使用当前有效花色。
						const suits = new Map();
						for (const option of options) {
							const suit = get.suit(option.card);
							if (lib.suit.includes(suit) && !suits.has(suit)) suits.set(suit, option);
						}
						if (suits.size === 4) return [...suits.values()];
					}
					return options.slice(0, 4);
				});
			});
		},
		check: (e, p) => attitudeOf(p, e.player) > 0,
		round: 1,
		trigger: { global: "dying" },
		filter: (e, p) => e.player !== p,
		async content(e, t, p) {
			await save(p, t.player);
		},
	},
	jiecao: {
		trigger: { player: "dying" },
		direct: true,
		async content(e, t, p) {
			for (const x of game
				.filterPlayer(o => o !== p && p.hasAllHistory("useCard", u => u.card.name === "tao" && u.targets.includes(o)))
				.sortBySeat()) {
				if (await x.chooseBool("结草：是否发动躬亲？").forResultBool()) {
					p.logSkill(e.name, x);
					await save(x, p);
					break;
				}
			}
		},
	},
	jianshu: {
		trigger: { player: "phaseZhunbeiBegin" },
		marktext: "疏",
		intro: { content: "expansion", markcount: "expansion" },
		onremove(p, key) {
			// 跨角色交换由 swapGenerals 迁移，暗置时仍保留在武将牌上。
			if (_status._isSwitchPos || slot(p, "gz_xf_huangquan") >= 0) return;
			const cards = p.getExpansions(key);
			if (cards.length) p.loseToDiscardpile(cards);
		},
		async content(e, t, p) {
			const cards = get.cards(3);
			await game.cardsGotoOrdering(cards);
			const move = p.chooseToMove("谏疏：调整牌堆并留下恰好一张疏", true);
			move.set("list", [["牌堆顶", cards], ["牌堆底"], ["疏"]]);
			move.set("filterOk", l => l[2].length === 1);
			move.set("processAI", l => {
				const ordered = l[0][1].slice().sort((a, b) => get.value(b, get.player()) - get.value(a, get.player()));
				return [ordered.slice(0, 2), [], ordered.slice(2)];
			});
			const [top, bottom, pile] = (await move.forResult()).moved;
			for (const c of top.reverse()) ui.cardPile.insertBefore(c, ui.cardPile.firstChild);
			for (const c of bottom) ui.cardPile.appendChild(c);
			game.updateRoundNumber();
			await p.addToExpansion(pile, "gain2").gaintag.add("gz_bc_jianshu");
			const o = await pick(
				p,
				"谏疏：选择同势力角色",
				game.filterPlayer(x => x !== p && ally(p, x)),
				true, x => get.player().getExpansions("gz_bc_jianshu").length >= x.hp ? 10 - x.hp : 1 / x.hp
			);
			if (!o) return;
			const i = slot(p, "gz_xf_huangquan");
			if (i < 0 || (await offerSwap(o, p, o, "谏疏", { first: i, plan: ai.swapPlan(p, i, o) }))) return;
			if (i === 1) await p.changeVice(true);
			else {
				const options = _status.characterlist
					.filter(id => groupOf(id).includes(p.identity) && !id.startsWith("gz_jun_"))
					.randomGets(3);
				if (options.length)
					await replace(p, i, (await p.chooseButton(["谏疏：变更主将", [options, "character"]], true).set("scoreI", i).set("ai", b => get.guozhanReplacementValue(get.player(), get.event().scoreI, b.link, get.player())).forResult()).links[0]);
			}
		},
	},
	zhongqin: {
		enable: "chooseToUse",
		position: "x",
		filterCard: (c, p) => p.getExpansions("gz_bc_jianshu").includes(c),
		selectCard: -1,
		viewAs: { name: "wuxie", cardtags: ["guo"] },
		viewAsFilter: p => p.getExpansions("gz_bc_jianshu").length >= Math.max(1, p.hp),
		hiddenCard: (p, n) => n === "wuxie" && p.getExpansions("gz_bc_jianshu").length >= Math.max(1, p.hp),
	},
	gongao: {
		trigger: { source: "dieAfter" },
		forced: true,
		ai: { noDieAfter2: true },
		async content(e, t, p) {
			const group = t.player.identity;
			const others = () => game.filterPlayer(o => group !== "ye" && group !== "unknown" && o.identity === group);
			for (const x of others().sortBySeat()) if (x.isIn()) await x.damage(p);
			p.when({ global: "phaseEnd" }).step(async () => {
				if (p.isIn() && !others().length) p.insertPhase();
			});
		},
	},
	juyi: {
		scoreActivation() {
			return !get.event().scoreSecede || !game.hasPlayer(x => x !== get.player() && isAlly(get.player(), x));
		},
		trigger: { player: "showCharacterAfter" },
		filter: (e, p) => e.toShow.includes("gz_bc_zhugedan") && !p.storage.gz_bc_juyi_seen,
		direct: true,
		async content(e, t, p) {
			p.storage.gz_bc_juyi_seen = true;
			const secede = p.name1 === "gz_bc_zhugedan" && p.identity !== "ye" && !game.hasPlayer(o => o.identity === "unknown");
			if (!(await p.chooseBool(get.prompt2(e.name)).set("scoreSecede", secede).set("ai", () => lib.skill.gz_bc_juyi.scoreActivation()).forResultBool())) return;
			p.logSkill(e.name);
			const n = game.countGroup();
			if (n) {
				await p.chooseToGuanxing(n);
				await p.draw(n);
			}
			if (p.name1 === "gz_bc_zhugedan" && p.identity !== "ye" && !game.hasPlayer(o => o.identity === "unknown")) {
				game.broadcastAll(o => {
					o.identity = "ye";
					o.trueIdentity = "ye";
					o.setIdentity("ye");
				}, p);
				p.addMark("yexinjia_mark", 1);
			}
		},
	},
	zhuliu: {
		mod: {
			aiOrder(p, card, order) {
				if (p !== _status.currentPhase || !card?.name || order <= 0) return;
				const run = p.storage.gz_bc_zhuliu_run || 0;
				if (damage(card)) {
					if (p.isDamaged() && (run === 1 || p.hp === 1)) return order + 12;
				} else if (run === -2 && !get.tag(card, "recover")) return 0;
			},
		},
		trigger: { player: "useCard" },
		forced: true,
		popup: false,
		filter: (e, p) => p === _status.currentPhase,
		async content(e, t, p) {
			const kind = damage(t.card) ? 1 : get.tag(t.card, "recover") ? 0 : -1;
			const old = p.storage.gz_bc_zhuliu_run || 0;
			p.addTempSkill("gz_bc_zhuliu_run", turn);
			const n = (p.storage.gz_bc_zhuliu_run = old * kind > 0 ? old + kind : kind);
			if (n === 2 || n === -3) {
				p.storage.gz_bc_zhuliu_run = 0;
				if (n === 2) await p.recover();
				else await p.loseHp();
			}
		},
		subSkill: { run: { ...record } },
	},
	dielang: {
		trigger: { source: "damageBegin1" },
		forced: true,
		filter: (e, p) => e.card?.name === "sha" && e.player !== p && p.hp === e.player.hp,
		async content(e, t) {
			t.num++;
		},
	},
	weijing: {
		enable: "chooseToUse",
		round: 1,
		filter: (e, p) => p.countCards("h") && ["sha", "shan"].some(n => e.filterCard(virtual(n), p, e)),
		hiddenCard: (p, n) => ["sha", "shan"].includes(n) && p.countCards("h") && !p.hasMark("gz_bc_weijing_roundcount"),
		chooseButton: {
			dialog(e, p) {
				return ui.create.dialog(
					"卫境",
					[["sha", "shan"].filter(n => e.filterCard(virtual(n), p, e)).map(n => ["基本", "", n]), "vcard"],
					"hidden"
				);
			},
			backup(links) {
				return { filterCard: () => false, selectCard: -1, viewAs: virtual(links[0][2]), round: 1 };
			},
		},
		ai: { respondSha: true, respondShan: true, order: 6, result: { player: 1 } },
	},
	qingzhong: {
		check: (_e, p) => jinAI.exchange(p),
		trigger: { player: "phaseUseBegin" },
		async content(e, t, p) {
			await p.draw(2);
			t.bcQingzhong = p;
		},
		group: "gz_bc_qingzhong_swap",
		subSkill: {
			swap: {
				trigger: { player: "phaseUseEnd" },
				forced: true,
				filter: (e, p) => e.bcQingzhong === p,
				async content(e, t, p) {
					const o = await pick(
						p,
						"清忠：选择手牌最少的角色",
						game.filterPlayer(x => x.isMinHandcard())
					);
					if (o && o !== p) await p.swapHandcards(o);
				},
			},
		},
	},
	weigu: {
		scoreChoice() {
			const p = get.player();
			return get.event().safeDefense && p.hasCard(c => ai.safeDiscard(p, c), "he") ? 1 : 0;
		},
		scoreDiscard(c) {
			const p = get.player();
			return get.event().safeDefense && ai.safeDiscard(p, c) ? 10 - get.value(c, p) : -1;
		},
		trigger: { player: "useCardToPlayered", target: "useCardToTargeted" },
		forced: true,
		filter: e => e.card.name === "sha",
		async content(e, t, p) {
			let c;
			const safeDefense = ai.canDefend(p, t);
			if (p.countDiscardableCards(p, "he") && (await select(p, "维谷", ["摸牌并展示", "弃牌"], () => lib.skill.gz_bc_weigu.scoreChoice(), { safeDefense })) === "弃牌")
				c = (await p.chooseToDiscard("he", true).set("safeDefense", safeDefense).set("ai", c => lib.skill.gz_bc_weigu.scoreDiscard(c)).forResult()).cards?.[0];
			else {
				c = (await p.draw().forResult())[0];
				if (c) await p.showCards([c]);
			}
			if (c) for (const o of [t.player, t.target]) remember(o, "gz_bc_weigu_ban", get.suit(c));
		},
		subSkill: {
			ban: {
				...record,
				mod: {
					cardEnabled(c, p) {
						if (used(p, "gz_bc_weigu_ban", get.suit(c, p))) return false;
					},
				},
			},
		},
	},
	duyun: {
		scoreControl() {
			return ai.transport(get.player(), get.event().scoreTargets).dir;
		},
		scoreCard(c) {
			return ai.material(get.player(), c);
		},
		enable: "phaseUse",
		usable: 1,
		multitarget: true,
		selectTarget: [2, Infinity],
		filterTarget: () => true,
		filterOk: () => connected(ui.selected.targets),
		ai: {
			order: 6,
			result: { player: (p, x) => ai.transport(p).targets.includes(x) ? 1 : -1 },
		},
		async content(e, t, p) {
			const dir = await select(p, "督运", ["下家方向", "上家方向"], () => lib.skill.gz_bc_duyun.scoreControl(), { scoreTargets: e.targets });
			const gifts = [];
			for (const x of e.targets.slice().sortBySeat()) {
				if (!x.countCards("h")) continue;
				const c = (await x.chooseCard("督运：扣置一张手牌", "h", true).set("ai", c => lib.skill.gz_bc_duyun.scoreCard(c)).forResult()).cards?.[0];
				if (c) gifts.push([x, dir === "下家方向" ? x.getNext() : x.getPrevious(), c]);
			}
			for (const [x, o, c] of gifts) if (x.getCards("h").includes(c) && o.isIn()) await x.give(c, o, false);
			for (const [, o, c] of gifts) if (ally(p, o) && o.getCards("h").includes(c) && o.hasUseTarget(c)) await o.chooseUseTarget(c);
		},
	},
	hengzi: {
		legalTarget(_, p, x) {
			return canLeave(x);
		},
		scoreTarget(x) {
			return ai.removeTarget(get.player(), x);
		},
		trigger: { player: "useCardAfter" },
		filter: e => get.type(e.card) === "equip" && game.hasPlayer(canLeave),
		async cost(e, t, p) {
			e.result = await p.chooseTarget("横恣：移出一名角色", (_, p, x) => lib.skill.gz_bc_hengzi.legalTarget(_, p, x)).set("ai", x => lib.skill.gz_bc_hengzi.scoreTarget(x)).forResult();
		},
		async content(e) {
			leave(e.targets[0]);
		},
	},
	jieshou: {
		check: (e, p) => jinAI.hostile(p, e.player) > 0 && (p.hp > 1 || e.player.countCards("e") > 0),
		trigger: { target: "useCardToTargeted" },
		filter: (e, p) =>
			alone(e) &&
			e.player.identity !== "unknown" &&
			!ally(p, e.player) &&
			e.player.countDiscardableCards(p, "he") &&
			!p.hasSkill("gz_bc_jieshou_used"),
		async content(e, t, p) {
			await p.discardPlayerCard(t.player, "he", true);
			for (const o of game.filterPlayer(o => o !== t.player && positions(o, true).length).sortBySeat()) {
				if (await acceptJieshou(o, p)) {
					await o.draw();
					await p.draw();
					return;
				}
			}
			if ((await select(p, "孑守", ["本回合失效", "失去体力并摸两张牌"])) === "本回合失效")
				p.addTempSkill("gz_bc_jieshou_used", turn);
			else {
				await p.loseHp();
				await p.draw(2);
			}
		},
		subSkill: { used: { charlotte: true } },
	},
	raoxi: {
		check: (t, p) => ai.attack(p, t.player) > 0,
		trigger: { global: "phaseJieshuBegin" },
		filter: (e, p) =>
			e.player !== p &&
			!p.hasHistory("lose", l => l.cards2?.length) &&
			p.countMark("gz_bc_raoxi_count") < 2 &&
			p.canUse(sha(), e.player, false),
		async content(e, t, p) {
			p.addTempSkill("gz_bc_raoxi_count", { global: "roundStart" });
			p.addMark("gz_bc_raoxi_count", 1, false);
			await p.useCard(sha(), t.player, false);
		},
		subSkill: { count: { ...record } },
	},
	shili: {
		global: "gz_bc_shili_use",
		subSkill: {
			use: {
				enable: "phaseUse",
				usable: 1,
				filterTarget: (c, p, t) => p !== t && t.hasSkill("gz_bc_shili") && p.canCompare(t),
				async content(e, t, p) {
					const o = e.target,
						r = await p.chooseToCompare(o).forResult();
					if (r.tie) return;
					if (!r.bool) await o.draw();
					else {
						const i = slot(o, "gz_bc_zulang");
						if (i >= 0) await o.hideCharacter(i);
					}
				},
				ai: {
					order: 7,
					result: {
						player(p, target) {
							// 拼点由出牌者发起，避免用关键手牌冒险给祖郎补牌。
							if (!target || attitudeOf(p, target) >= 0 || !p.canCompare(target)) return 0;
							const threshold = target.countCards("h") > 2 ? 12 : 10;
							const best = p.getCards("h").sort((a, b) => get.number(b, p) - get.number(a, p))[0];
							if (!best || get.number(best, p) < threshold || get.name(best, p) === "tao") return 0;
							return get.value(best, p) < 6 ? 1 : 0;
						},
					},
				},
			},
		},
	},
	chuhai: {
		enable: "phaseUse",
		position: "hes",
		selectCard: 2,
		filterCard: true,
		selectTarget: 2,
		viewAs: { name: "juedou" },
		filter: (e, p) => !p.hasSkill("gz_bc_chuhai_used"),
		group: "gz_bc_chuhai_after",
		check: jinAI.pickMaterial,
		ai: { order: 6, result: { player: (p, t) => jinAI.clearTarget(null, p, t) } },
		subSkill: {
			used: { charlotte: true },
			after: {
				forced: true,
				trigger: { player: "useCardAfter" },
				filter: e => e.skill === "gz_bc_chuhai" && e.targets.length === 2 && e.targets.every(x => hit(x, e.card)),
				async content(e, t, p) {
					p.addTempSkill("gz_bc_chuhai_used", turn);
					if (p.hasSkill("gz_mouduan")) await p.draw(2);
					else await p.addSkill("gz_mouduan");
				},
			},
		},
	},
	wunan: {
		trigger: { global: "useCard" },
		usable: 1,
		filter: (e, p) =>
			damage(e.card) && e.player.hasSkill("gz_bc_wunan") && p.countDiscardableCards(p, "he") >= Math.max(2, e.targets.length),
		async cost(e, t, p) {
			e.result = await p.chooseToDiscard("无难军：令此牌不可响应", "he", Math.max(2, t.targets.length)).forResult();
		},
		async content(e, t) {
			t.directHit.addArray(game.players);
		},
	},
	xingshen: {
		check(_event, p) {
			const used = xingshenUses(p);
			// 重复发动时先按本次最低弃量数现有低值牌，摸到的牌事先未知。
			return !used || p.countCards("he", card =>
				lib.filter.cardDiscardable(card, p, "gz_bc_xingshen") && jinAI.pickMaterial(card) > 0) >= used + 1;
		},
		trigger: { global: "damageEnd" },
		filter: (e, p) => ally(p, e.player),
		async content(e, t, p) {
			const n = xingshenUses(p);
			await p.draw();
			await p.chooseToDiscard("he", [Math.max(1, n), Infinity], true);
		},
	},
	lishang: {
		trigger: { global: "useCard2" },
		filter: e => damage(e.card) && e.targets.length && discardClubs() > 1,
		async cost(e, t, p) {
			e.result = await p
				.chooseTarget("离伤：取消任意个目标", [1, t.targets.length], (_, p, x) => get.event().options.includes(x))
				.set("options", t.targets).set("use", t).set("ai", jinAI.protectTarget)
				.forResult();
		},
		async content(e, t, p) {
			t.targets.removeArray(e.targets);
			if (
				canLeave(p) &&
				_status.currentPhase?.isIn() &&
				(await _status.currentPhase.chooseBool("离伤：令阮籍移出游戏？").forResultBool())
			)
				leave(p);
		},
	},
	jiejun: {
		check: ai.rescueTrick,
		trigger: { global: "useCardToTarget" },
		filter: (e, p) =>
			trick(e.card) &&
			canLeave(e.target) &&
			(e.target.isMinHp() || e.target.isMinHandcard()) &&
			slot(p, "gz_bc_duangui") >= 0 &&
			p.isUnseen(slot(p, "gz_bc_duangui")),
		async content(e, t, p) {
			const x = t.target;
			await p.showCharacter(slot(p, "gz_bc_duangui"));
			leave(x);
			await p.draw(2);

			p.when({ global: ["useCardToTarget", "phaseZhunbeiBegin", "dieAfter"] })
				.filter(u => u !== t && ((u.player === x && ["phaseZhunbei", "die"].includes(u.name)) || (u.target === x && trick(u.card))))
				.step(async (ev, u) => {
					if (u.name !== "phaseZhunbei") return;
					const i = await chooseSlot(p, p, "劫君：暗置一张武将牌", null, positions(p, false), slot(p, "gz_bc_duangui"));
					if (i != null) await p.hideCharacter(i);
				});
		},
	},
	jianji: {
		trigger: { player: "damageEnd" },
		forced: true,
		marktext: "荐",
		intro: { content: "character" },
		onremove(p, k) {
			_status.characterlist.addArray(p.getStorage(k));
			delete p.storage[k];
		},
		async content(e, t, p) {
			const ids = _status.characterlist
				.filter(id => !id.startsWith("gz_jun_") && !id.startsWith("gz_shibing") && lib.character[id]?.group !== "ye")
				.randomGets(3);
			_status.characterlist.removeArray(ids);
			p.markAuto("gz_bc_jianji", ids);
			let n = 0;
			for (const group of ["wei", "shu", "wu", "qun", "jin", "han", "ye"]) {
				const pool = p.getStorage("gz_bc_jianji").filter(id => groupOf(id).includes(group));
				if (pool.length < 2) continue;
				const keep = (
					await p.chooseButton(["荐极：保留一张" + get.translation(group) + "势力武将牌", [pool, "character"]], true).forResult()
				).links[0];
				pool.remove(keep);
				p.unmarkAuto("gz_bc_jianji", pool);
				_status.characterlist.addArray(pool);
				n += pool.length;
			}
			if (n) await p.draw(n);
		},
	},
	shezhao: {
		scoreTarget(x) {
			return ai.recommend(get.player(), x, get.player().getStorage("gz_bc_jianji").filter(id => groupOf(id).includes(x.identity)));
		},
		scoreButton(b) {
			return get.guozhanReplacementValue(get.player(), 0, b.link, get.player()) - ai.slotValue(get.player(), 0, get.player()) + (get.player().hp <= 1 ? 20 : 1);
		},
		trigger: { player: "phaseDiscardEnd" },
		filter(e, p) {
			const a = phaseDiscards(e, p);
			return a.length && new Set(a.map(c => get.suit(c))).size === a.length && game.hasPlayer(o => o.hp === a.length);
		},
		async cost(e, t, p) {
			e.result = await p
				.chooseTarget("摄诏：选择体力值等于弃牌数的角色", (_, p, x) => x.hp === get.event().n)
				.set("n", phaseDiscards(t, p).length)
				.set("ai", x => lib.skill.gz_bc_shezhao.scoreTarget(x))
				.forResult();
		},
		async content(e, t, p) {
			const o = e.targets[0],
				pool = p.getStorage("gz_bc_jianji").filter(id => groupOf(id).includes(o.identity));
			if (pool.length && !get.is.jun(o.name1)) {
				const id = (await o.chooseButton(["摄诏：更换主将，否则失去体力", [pool, "character"]])
					.set("ai", b => lib.skill.gz_bc_shezhao.scoreButton(b)).forResult()).links?.[0];
				if (id) {
					p.unmarkAuto("gz_bc_jianji", [id]);
					await replace(o, 0, id);
					return;
				}
			}
			await o.loseHp();
		},
	},
	qinqing: {
		legalTarget(_, p, o) {
			return ally(p, o) && o.countCards("he");
		},
		scoreTarget(x) {
			return ai.recastTarget(get.player(), x);
		},
		scoreCard(c) {
			return ai.material(get.player(), c);
		},
		scoreActivation() {
			return shouldReplaceVice(get.player());
		},
		trigger: { global: ["loseAfter", "loseAsyncAfter"] },
		filter: (e, p) =>
			e.type === "discard" &&
			e.getlx !== false &&
			ally(p, e.discarder || e.getParent().player || e.player) &&
			game.hasPlayer(o => ally(p, o) && o.countCards("he")),
		async cost(e, t, p) {
			e.result = await p.chooseTarget("寝情：选择重铸者", (_, p, o) => lib.skill.gz_bc_qinqing.legalTarget(_, p, o)).set("ai", x => lib.skill.gz_bc_qinqing.scoreTarget(x)).forResult();
		},
		async content(e, t, p) {
			const o = e.targets[0],
				cards = (await o.chooseCard("he", "寝情：重铸一张牌", true).set("ai", c => lib.skill.gz_bc_qinqing.scoreCard(c)).forResult()).cards;
			if (cards?.length) {
				await o.recast(cards);
				if (!o.storage.gz_bc_qinqing_changed && (await o.chooseBool("寝情：变更副将？").set("ai", () => lib.skill.gz_bc_qinqing.scoreActivation()).forResultBool())) {
					o.storage.gz_bc_qinqing_changed = true;
					await o.changeVice();
				}
			}
		},
	},
	huisheng: {
		scoreCard(c) {
			return get.event().scoreAmount >= get.player().hp || isAlly(get.player(), get.event().scoreSource) ? 20 - get.value(c, get.player()) : ai.material(get.player(), c);
		},
		trigger: { player: "damageBegin4" },
		usable: 1,
		filter: (e, p) => e.source && e.source !== p && aimed(e.source, p) > 0 && p.countCards("h") >= aimed(e.source, p),
		async cost(e, t, p) {
			e.result = await p.chooseCard("贿生：展示手牌", "h", aimed(t.source, p))
				.set("scoreAmount", t.num).set("scoreSource", t.source)
				.set("ai", c => lib.skill.gz_bc_huisheng.scoreCard(c)).forResult();
		},
		async content(e, t, p) {
			const c = (await t.source.chooseButton(["贿生：获得其中一张牌", e.cards], true).set("ai", b => get.value(b.link, get.player())).forResult()).links[0];
			await p.give(c, t.source);
			t.cancel();
		},
	},
	xingzhu: {
		enable: "phaseUse",
		chooseButton: {
			dialog: () => ui.create.dialog("兴筑", [["使用勠力同心", "重铸"], "textbutton"], "hidden"),
			check(button) {
				const p = get.player();
				const spare = p.hasCard(c => equipment(c, p) && get.position(c) === "h" && p.getEquip(get.subtype(c)) && ai.buildValue(p, c) > 0, "h");
				return button.link === "重铸" ? (spare ? 2 : 0) : 1;
			},
			backup(l) {
				const recast = l[0] === "重铸";
				return {
					position: "he",
					filterCard: equipment,
					check: c => {
						const p = get.player();
						if (recast && (get.position(c) !== "h" || !p.getEquip(get.subtype(c)))) return -1;
						return ai.buildValue(p, c);
					},
					selectCard: 1,
					discard: false,
					lose: false,
					delay: false,
					...(recast
						? {
								ai: { result: { player: 1 } },
								async content(e, t, p) {
									remember(p, "gz_bc_xingzhu_used", get.subtype(e.cards[0]));
									await p.recast(e.cards);
								},
							}
						: {
								viewAs: { name: "lulitongxin" },
								async precontent(e, t, p) {
									remember(p, "gz_bc_xingzhu_used", get.subtype(e.result.cards[0]));
								},
							}),
				};
			},
		},
		filter: (e, p) => p.hasCard(c => equipment(c, p), "he"),
		subSkill: { used: { ...record } },
		ai: { order: 6, result: { player: p => p.hasCard(c => equipment(c, p) && ai.buildValue(p, c) > 0, "he") ? 1 : 0 } },
	},
	zhongshi: {
		trigger: { player: "damageBegin3" },
		forced: true,
		filter: (e, p) => p.isLinked() && e.hasNature() && e.notLink(),
		async content(e, t, p) {
			for (const o of game.filterPlayer(o => o !== p && ally(p, o) && o.isLinked()).sortBySeat()) {
				if (o.isLinked()) await o.link(false);
			}
			t.num++;
		},
	},
	guifa: {
		trigger: { source: "damageBegin1" },
		forced: true,
		filter: (e, p) => e.card && get.color(e.card, p) !== "red" && e.getParent("useCard")?.player === p,
		async content(e, t) {
			t.nature = "fire";
		},
		group: ["gz_bc_guifa_miss", "gz_bc_guifa_after"],
		subSkill: {
			miss: {
				trigger: { global: ["shaMiss", "eventNeutralized"] },
				silent: true,
				forced: true,
				filter: (e, p) => e.getParent("useCard")?.player === p,
				async content(e, t) {
					const use = t.getParent("useCard");
					use.bcMiss ??= [];
					use.bcMiss.add(t.target || t._neutralize_event?.player);
				},
			},
			after: {
				trigger: { player: "useCardAfter" },
				forced: true,
				filter: (e, p) =>
					get.color(e.card, p) !== "black" && e.bcMiss?.length && game.hasPlayer(o => o !== p && !e.bcMiss.includes(o)),
				async content(e, t, p) {
					const o = await pick(
						p,
						"诡法：造成雷电伤害",
						game.filterPlayer(o => o !== p && !t.bcMiss.includes(o)),
						true, x => get.damageEffect(x, get.player(), get.player(), "thunder")
					);
					if (o) await o.damage(1, "thunder", p);
				},
			},
		},
	},
	yibian: {
		scoreTarget(target) {
			return get.guozhanAttackScore(get.player(), target, sha());
		},
		trigger: { global: "phaseEnd" },
		filter: (e, p) =>
			game
				.getGlobalHistory("everything", u => u.name === "damage" && u.hasNature() && u.player.hasHistory("damage", x => x === u))
				.reduce((n, x) => n + x.num, 0) >= 3 && p.hasUseTarget(sha(), true, false),
		check: (e, p) => game.hasPlayer(o => p.canUse(sha(), o, true, false) && get.effect(o, sha(), p, p) > 0),
		async content(e, t, p) {
			p.addTempSkill("gz_bc_yibian_more", "useCardAfter");
			try {
				await p.chooseUseTarget(sha(), true, false).set("ai", target => lib.skill.gz_bc_yibian.scoreTarget(target));
			} finally {
				p.removeSkill("gz_bc_yibian_more");
			}
		},
		subSkill: {
			more: {
				charlotte: true,
				mod: {
					selectTarget(c, p, r) {
						if (c.name === "sha" && r[1] > 0) r[1] += game.countPlayer(o => ally(p, o));
					},
				},
			},
		},
	},
	jiezhao: {
		scoreCard: jinAI.helpCard,
		trigger: { global: "yingbianZhuzhanBegin" },
		direct: true,
		filter: (e, p) => !e.bcHelp && p.countCards("he") && (e.player !== p || trick(e.card)),
		async content(e, t, p) {
			const cards = (await p.chooseCard("截诏：置于牌堆顶以助战", "he").set("actor", t.player).set("ai", card => lib.skill.gz_bc_jiezhao.scoreCard(card)).forResult()).cards;
			if (!cards?.length) return;
			p.logSkill(e.name);
			await p.lose(cards, ui.cardPile, "insert");
			game.updateRoundNumber();
			t.bcHelp = p;
			t.zhuzhanresult = p;
			t.zhuzhanresult2 = { bool: true, cards };
			if (typeof t.afterYingbianZhuzhan === "function") t.afterYingbianZhuzhan(t, t._trigger);
			t.result = { bool: true };
			t.finish();
		},
		group: "gz_bc_jiezhao_change",
		subSkill: {
			change: {
				trigger: { global: "yingbianZhuzhanAfter" },
				direct: true,
				filter: (e, p) => e.zhuzhanresult === p && trick(e.card) && e._trigger?.targets?.length,
				async content(e, t, p) {
					const use = t._trigger,
						actor = t.player;
					const names = lib.inpile.filter(
						n =>
							n !== t.card.name &&
							get.type(n) === "trick" &&
							!lib.card[n].changeTarget &&
							!lib.card[n].multitarget &&
							!lib.card[n].notarget &&
							get.select(lib.card[n].selectTarget ?? 1)[1] === 1 &&
							use.targets.some(x => actor.canUse(virtual(n), x))
					);
					if (!names.length) return;
					const link = (
						await p.chooseButton(["截诏：替换为单目标普通锦囊", [names.map(n => ["锦囊", "", n]), "vcard"]]).forResult()
					).links?.[0];
					if (!link) return;
					const card = virtual(link[2]),
						o = await pick(
							p,
							"截诏：指定一个原目标",
							use.targets.filter(x => actor.canUse(card, x))
						);
					if (!o) return;
					use.all_excluded = true;
					use.targets.length = 0;
					await actor.useCard(card, o);
				},
			},
		},
	},
};
function phaseDiscards(e, p) {
	return p.getHistory("lose", l => l.type === "discard" && l.getParent("phaseDiscard") === e).flatMap(l => l.cards2);
}
function xingshenUses(player) {
	return player.getHistory("useSkill", use => use.skill === "gz_bc_xingshen").length;
}
function aimed(o, p) {
	return o.getHistory("useCard", u => u.targets?.includes(p)).length;
}
function equipment(c, p) {
	return get.type(c) === "equip" && !used(p, "gz_bc_xingzhu_used", get.subtype(c));
}

const voices = {
	guixin: ["skill/choutao1.mp3", "skill/choutao2.mp3"],
	dizai: ["skill/xiangshu1.mp3", "skill/xiangshu2.mp3"],
	xuming: ["skill/yuxu1.mp3", "skill/yuxu2.mp3"],
	jingde: ["skill/xjshijian1.mp3", "skill/xjshijian2.mp3"],
	zhusai: ["skill/qiaomeng1.mp3", "skill/qiaomeng2.mp3"],
	yanhang: ["skill/yicong1.mp3", "skill/yicong2.mp3"],
	jianshu: ["skill/xinfu_jianji1.mp3", "skill/xinfu_jianji2.mp3"],
	zhongqin: ["skill/xinfu_dianhu1.mp3", "skill/xinfu_dianhu2.mp3"],
	gongao: ["skill/gongao1.mp3", "skill/gongao2.mp3"],
	juyi: ["skill/juyi1.mp3", "skill/juyi2.mp3"],
	zhuliu: ["skill/lianzhou1.mp3", "skill/lianzhou2.mp3"],
	dielang: ["skill/jinglan1.mp3", "skill/jinglan2.mp3"],
	weijing: ["skill/weijing1.mp3", "skill/weijing2.mp3"],
	qingzhong: ["skill/qingzhong1.mp3", "skill/qingzhong2.mp3"],
	weigu: ["skill/olzhenying1.mp3", "skill/olzhenying2.mp3"],
	duyun: ["skill/duliang1.mp3", "skill/duliang2.mp3"],
	hengzi: ["skill/fulin1.mp3", "skill/fulin2.mp3"],
	jieshou: ["skill/oldaili1.mp3", "skill/oldaili2.mp3"],
	chuhai: ["skill/chuhai1.mp3", "skill/chuhai2.mp3"],
	xingshen: ["skill/dczhaowen1.mp3", "skill/dczhaowen2.mp3"],
	lishang: ["skill/dcjiudun1.mp3", "skill/dcjiudun2.mp3"],
	jiejun: ["skill/scschihe1.mp3"],
	jianji: ["skill/guizao1.mp3", "skill/guizao2.mp3"],
	shezhao: ["skill/jiyu1.mp3", "skill/jiyu2.mp3"],
	qinqing: ["skill/qinqing1.mp3", "skill/qinqing2.mp3"],
	huisheng: ["skill/huisheng1.mp3", "skill/huisheng2.mp3"],
	xingzhu: ["skill/jishe1.mp3", "skill/jishe2.mp3"],
	zhongshi: ["skill/lianhuo1.mp3", "skill/lianhuo2.mp3"],
};
export default Object.fromEntries(Object.entries(skills).map(([key, info]) => ["gz_bc_" + key, { ...info, audio: voices[key] ?? false }]));

async function acceptJieshou(o, p) {
	const benefit = o === p ? 3 : get.guozhanLikelyAlly(o, p) ? 2.5 : 0.5;
	const preferred = get.guozhanReveal(o, [-1, ...positions(o, true)], { benefit }).slot;
	const accept = await o.chooseBool("孑守：明置一张武将牌并与罗宪各摸一张牌？").set("showSlot", preferred >= 0).set("ai", () => get.event().showSlot).forResultBool();
	return accept && reveal(o, o, preferred);
}
