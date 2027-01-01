import { plannedDiscard, discardPlan } from "./discardPlan.js";
import * as jinAI from "./jinDefianceAI.js";
import { game, get, lib, ui, _status } from "noname";
import * as xia from "./buchenXiaAI.js";
import { createDecisionContext } from "../../ai/context.js";
import { isEnemy } from "../../ai/queries.js";
import { friend, enemy, keepBasic } from "../../ai/tactical.js";

const ally = (a, b) => a === b || (!!b && a.isFriendOf(b));
const juyiTarget = (target, player) => target === player ? "你自己" : get.translation(target);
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
async function pick(p, prompt, list, forced = true, score = get.attitude2, context) {
	if (!list.length) return;
	const result = await p
		.chooseTarget(prompt, forced, (_, p, t) => get.event().options.includes(t))
		.set("options", list).set("scoreSource", context?.scoreSource)
		.set("ai", score)
		.forResult();
	return result.targets?.[0];
}
async function select(p, prompt, options) {
	if (options.length === 1) return options[0];
	return (await p.chooseControl(options).set("prompt", prompt).forResult()).control;
}
const canLeave = t => t.isIn() && t !== _status.currentPhase && !t.isDying();
function leave(t) {
	if (canLeave(t)) t.addTempSkill("diaohulishan", turn);
}
const alone = e => e.targets?.length === 1;
const hit = (p, c) => p.hasHistory("damage", e => e.card === c);
const positions = (p, hidden) => [0, 1].filter(i => p.isUnseen(i) === hidden);
import { chooseSlot } from "../../generalSwap.js";
const inFormation = p => game.countPlayer() >= 4 && (p.inline() || p.siege() || p.sieged());
function together(p, t) {
	if (!inFormation(p) || !ally(p, t)) return false;
	return p === t || p.inline(t) || game.hasPlayer(o => o.sieged() && p.siege(o) && t.siege(o));
}
function redTrick(c, p) {
	return !inFormation(p) && get.suit(c, false) === "heart" && get.type2(c, false) === "trick";
}
const invaders = p => game.filterPlayer(o => o !== p && !ally(p, o) && o.inRange(p));
const losses = (e, p) =>
	p
		.getHistory("lose", l => l.type === "discard" && l.getParent("phaseDiscard") === e)
		.flatMap(l => l.cards2)
		.filterInD("d");
function replies() {
	const responses = game
		.getGlobalHistory("everything", u => ["useCard", "respond"].includes(u.name) && u.respondTo)
		.map(u => u.respondTo[1]);
	return [...new Set(responses.filter(damage).map(c => c.name))];
}
function qualify(p, t) {
	return Number(!!inFormation(t)) + Number(t.getSkills().length > p.getSkills().length) + Number(!t.isDamaged());
}
const tricks = () => lib.inpile.filter(n => get.type(n) === "trick" && damage(virtual(n)));
// 观微和数荐均由技能拥有者弃牌，收益落在当前回合角色身上。
function supportCost(card, owner, recipient, benefit) {
	const view = createDecisionContext(owner, get, game.players);
	if (view.attitude(recipient.playerid) <= 0 || recipient.hasSkillTag("nogain")) return -1;
	if (keepBasic(view, get.name(card, owner))) return -1;
	return benefit - get.value(card, owner);
}

function suits(e) {
	return e.player.getHistory("useCard", u => u.getParent("phaseUse") === e).map(u => get.suit(u.card));
}
const banColor = (c, p) => (used(p, "gz_bc_pianan_ban", get.color(c, p)) ? false : undefined);
const bonusTarget = (e, p) =>
	game.filterPlayer(x => !e.targets.includes(x) && lib.filter.targetEnabled2(e.card, p, x) && lib.filter.targetInRange(e.card, p, x));
const huos = p => p.getExpansions("gz_bc_huomai");
const coins = p => p.getExpansions("gz_bc_liuzhuan");
const targetCount = p => game.getGlobalHistory("useCard", u => u.targets?.includes(p)).length;
const mark = { intro: { content: "expansion", markcount: "expansion" }, onremove: true };
async function order(p, o, j, card) {
	const r = await o.chooseJunlingControl(p, j.junling, j.targets)
		.set("orderCard", card)
		.set("ai", () => lib.skill.gz_bc_bingjie.scoreOrder())
		.set("choiceList", ["执行军令", "不执行"]).forResult();
	if (r.index !== 0) return false;
	await o.carryOutJunling(p, j.junling, j.targets);
	return true;
}
const skills = {
	xuelu: {
		scoreCard(c) {
			return xia.bloodCost(get.player(), c);
		},
		scoreTarget(x) {
			const view = createDecisionContext(get.player(), get, game.players);
			return friend(view, x.playerid) ? -10 : -view.attitude(x.playerid);
		},
		mod: { aiOrder: xia.bloodOrder },
		trigger: { player: ["useCardAfter", "phaseJieshuBegin"] },
		forced: true,
		filter: (e, p) =>
			e.name === "useCard"
				? p === _status.currentPhase && trick(e.card)
				: p.getCardUsable("sha") > 0 && game.hasPlayer(o => o !== p && o.countDiscardableCards(p, "he")),
		async content(e, t, p) {
			if (t.name === "useCard") {
				const c = (await p.chooseToDiscard("he", true).set("ai", c => lib.skill.gz_bc_xuelu.scoreCard(c)).forResult()).cards?.[0];
				p.addTempSkill("gz_bc_xuelu_more", turn);
				p.addMark("gz_bc_xuelu_more", 1, false);
				if (c && get.type(c) === "basic" && get.color(c) === "red") await p.draw();
			} else {
				const o = await pick(
					p,
					"血路：弃置其他角色的牌",
					game.filterPlayer(x => x !== p && x.countDiscardableCards(p, "he")),
					true,
					x => lib.skill.gz_bc_xuelu.scoreTarget(x)
				);
				if (o) await p.discardPlayerCard(o, "he", [1, p.getCardUsable("sha")], true);
			}
		},
		subSkill: {
			more: {
				...record,
				mod: {
					cardUsable(c, p, n) {
						if (c.name === "sha") return n + p.countMark("gz_bc_xuelu_more");
					},
				},
			},
		},
	},
	juyi_shu: {
		check: xia.protect,
		trigger: { global: "useCardToTarget" },
		filter: (e, p) => (p === e.target || e.target.hp === 1) && !e.excluded.includes(e.target) && trick(e.card) && damage(e.card),
		logTarget: "target",
		prompt(e, p) {
			const target = juyiTarget(e.target, p);
			return "是否发动【拒役】，取消【" + get.translation(e.card.name) + "】对" + target + "的效果？";
		},
		async content(e, t, p) {
			t.excluded.add(t.target);
			const target = juyiTarget(t.target, p);
			if (
				!(await p
					.chooseToUse({
						prompt: `拒役：已取消【${get.translation(t.card.name)}】对${target}的效果。请对${get.translation(t.player)}使用【杀】，否则失去1点体力`,
						filterCard: { name: "sha" },
						filterTarget: (c, p, x) => x === get.event().victim && lib.filter.filterTarget(c, p, x),
						victim: t.player,
					})
					.forResultBool())
			)
				await p.loseHp();
		},
	},
	yingshou: {
		trigger: { global: "useCard" },
		forced: true,
		filter: (e, p) =>
			e.card.name === "sha" && together(p, e.player) && e.player.getHistory("useCard", u => u.card.name === "sha")[0] === e,
		async content(e, t) {
			await t.player.draw();
		},
		mod: {
			cardname(c, p) {
				if (redTrick(c, p)) return "sha";
			},
		},
	},
	zhongyi: {
		scoreButton(b) {
			return xia.convert(get.player(), b.link[2]);
		},
		trigger: { global: "phaseJieshuBegin" },
		filter: (e, p) => p !== e.player && p.countCards("he") && replies().some(n => p.hasUseTarget(virtual(n))),
		async cost(e, t, p) {
			const list = replies().filter(n => p.hasUseTarget(virtual(n)));
			const { bool, links } = await p
				.chooseButton(["踵乂：失去体力并转化一张牌", [list.map(n => [get.type(n), "", n]), "vcard"]])
				.set("ai", b => lib.skill.gz_bc_zhongyi.scoreButton(b))
				.forResult();
			e.result = bool && links?.length ? { bool: true, cost_data: links[0][2] } : { bool: false };
		},
		async content(e, t, p) {
			const name = e.cost_data;
			await p.loseHp();
			if (!p.isIn() || !p.countCards("he")) return;
			const cards = (await p.chooseCard("he", true, "踵乂：转化一张牌").set("ai", c => 8 - get.value(c, get.player())).forResult()).cards;
			if (!cards?.length) return;
			const card = get.autoViewAs({ name }, cards);
			await p.chooseUseTarget(card, cards, true);
			if (p.hasHistory("sourceDamage", u => u.getParent("gz_bc_zhongyi") === e && u.card?.name === name)) await p.recover();
		},
	},
	kanzhen: {
		scoreTarget(x) {
			return xia.banquetScore(get.player(), x, get.event().getParent().scoreNames);
		},
		enable: "phaseUse",
		usable: 1,
		filter: (e, p) => p.countCards("h") && p.hasUseTarget(virtual("lianjunshengyan")),
		async content(e, t, p) {
			const hand = p.getCards("h");
			const names = hand.map(c => get.name(c, p));
			await p.lose(hand, ui.cardPile, "insert");
			game.updateRoundNumber();
			await p.chooseUseTarget(virtual("lianjunshengyan"), true)
				.set("scoreNames", names)
				.set("ai", x => lib.skill.gz_bc_kanzhen.scoreTarget(x));
		},
		group: "gz_bc_kanzhen_show",
		subSkill: {
			show: {
				trigger: { global: "drawAfter" },
				forced: true,
				filter: (e, p) => e.player !== p && e.getParent()?.name === "lianjunshengyan" && e.getParent("gz_bc_kanzhen")?.player === p,
				async content(e, t, p) {
					await t.player.showHandcards();
					if (t.player.countCards("h", "sha")) await t.player.damage(p);
				},
			},
		},
		ai: { order: 5, result: { player: xia.banquet } },
	},
	pianan: {
		enable: ["chooseToUse", "chooseToRespond"],
		position: "hes",
		viewAs: { name: "shan" },
		filterCard(c, p) {
			const u = get.event();
			const card = u.respondTo?.[1] || u.getParent()?.card;
			return card && get.color(c, p) !== get.color(card);
		},
		group: "gz_bc_pianan_lock",
		ai: { respondShan: true },
		subSkill: {
			lock: {
				trigger: { player: ["useCardAfter", "respondAfter"] },
				forced: true,
				filter: e => e.skill === "gz_bc_pianan" && e.respondTo,
				async content(e, t, p) {
					for (const x of [p, t.respondTo[0]]) remember(x, "gz_bc_pianan_ban", get.color(t.cards[0]));
				},
			},
			ban: { ...record, mod: { cardEnabled: banColor, cardRespondable: banColor, cardSavable: banColor } },
		},
	},
	hefu: {
		trigger: { global: "useCardAfter" },
		forced: true,
		usable: 1,
		filter: e => !!e.card.yingbian,
		async content(e, t, p) {
			await p.draw();
			await t.player.draw();
		},
	},
	yongyi: {
		legalTarget(_, p, x) {
			return x !== p && positions(x, false).length;
		},
		scoreTarget(x) {
			return jinAI.hostile(get.player(), x);
		},
		trigger: { player: "damageEnd" },
		async cost(e, t, p) {
			e.result = await p
				.chooseTarget("雍仪：选择有明置武将的其他角色", (_, p, x) => lib.skill.gz_bc_yongyi.legalTarget(_, p, x))
				.set("ai", x => lib.skill.gz_bc_yongyi.scoreTarget(x))
				.forResult();
		},
		async content(e, t, p) {
			const x = e.targets[0];
			if ((await select(x, "雍仪", ["暗置武将", "失去体力"])) === "失去体力") {
				await x.loseHp();
				return;
			}
			const i = await chooseSlot(p, x, "雍仪", null, positions(x, false));
			if (i == null) return;
			remember(x, "gz_bc_yongyi_hide", x["name" + (i + 1)]);
			await x.hideCharacter(i);
		},
		subSkill: {
			hide: {
				...record,
				mod: {
					guozhanRevealEnabled(p, name) {
						if (used(p, "gz_bc_yongyi_hide", name)) return false;
					},
				},
			},
		},
	},
	baolie: {
		legalTarget(_, p, o) {
			return invaders(p).includes(o);
		},
		scoreTarget(x) {
			return xia.challenge(get.player(), x);
		},
		trigger: { player: "phaseUseBegin" },
		forced: true,
		filter: (e, p) => invaders(p).length,
		async content(e, t, p) {
			const list = invaders(p);
			const targets =
				list.length <= p.hp
					? list
					: (
							await p
								.chooseTarget("豹烈：选择至少" + p.hp + "名角色", [p.hp, list.length], true, (_, p, o) => lib.skill.gz_bc_baolie.legalTarget(_, p, o))
								.set("ai", x => lib.skill.gz_bc_baolie.scoreTarget(x))
								.forResult()
						).targets;
			for (const x of targets.sortBySeat()) {
				if (!p.isIn() || !x.isIn()) continue;
				const ok = await x
					.chooseToUse({
						prompt: "豹烈：对夏侯霸使用杀，否则被弃置一张牌",
						filterCard: { name: "sha" },
						targetRequired: true,
						filterTarget: (c, o, y) => y === get.event().victim && lib.filter.filterTarget(c, o, y),
						victim: p,
					})
					.forResultBool();
				if (!ok && x.countDiscardableCards(p, "he")) await p.discardPlayerCard(x, "he", true);
			}
		},
		mod: {
			targetInRange(c, p, t) {
				if (c.name === "sha" && t.hp >= p.hp) return true;
			},
			cardUsableTarget(c, p, t) {
				if (c.name === "sha" && t.hp >= p.hp) return true;
			},
		},
	},
	guangao: {
		scoreTarget(x) {
			return xia.extraSha(get.event().scoreSource, get.player(), x);
		},
		scoreExcludedTarget(x) {
			return friend(createDecisionContext(get.player(), get, game.players), x.playerid) ? 1 : -1;
		},
		trigger: { global: "useCard2" },
		direct: true,
		filter: (e, p) =>
			e.card.name === "sha" &&
			(p === e.player || (e.player.inRange(p) && !e.targets.includes(p))) &&
			bonusTarget(e, e.player).some(x => p === e.player || x === p),
		async content(e, t, p) {
			const x = await pick(
				t.player,
				"犷骜：增加一个目标",
				bonusTarget(t, t.player).filter(x => p === t.player || x === p),
				false,
				x => lib.skill.gz_bc_guangao.scoreTarget(x), { scoreSource: p }
			);
			if (x) {
				p.logSkill(e.name, x);
				t.targets.add(x);
				t.bcGuangao = p;
			}
		},
		group: "gz_bc_guangao_draw",
		subSkill: {
			draw: {
				trigger: { player: "useCardToPlayered", target: "useCardToTargeted" },
				forced: true,
				filter: (e, p) => e.getParent().bcGuangao === p && (e.player !== p || e.isFirstTarget) && p.countCards("h") % 2 === 0,
				async content(e, t, p) {
					await p.draw();
					const { targets } = await p
						.chooseTarget("犷骜：令杀对任意名目标无效", [1, t.targets.length], (_, p, x) => get.event().options.includes(x))
						.set("options", t.targets)
						.set("ai", x => lib.skill.gz_bc_guangao.scoreExcludedTarget(x))
						.forResult();
					if (targets) t.getParent().excluded.addArray(targets);
				},
			},
		},
	},
	shicai: {
		trigger: { player: "damageEnd" },
		forced: true,
		async content(e, t, p) {
			if (t.num === 1) await p.draw(2);
			else if (t.num > 1 && p.countCards("h")) await p.discard(p.getCards("h"));
		},
	},
	chenglve: {
		trigger: { global: "useCardAfter" },
		usable: 1,
		filter: (e, p) => e.targets?.length > 1 && ally(p, e.player),
		async content(e, t, p) {
			await t.player.draw();
			if (hit(p, t.card)) {
				const x = await pick(
					p,
					"成略：给予阴阳鱼",
					game.filterPlayer(o => ally(p, o)),
					false
				);
				if (x) x.addMark("yinyang_mark", 1);
			}
		},
	},
	zhangding: {
		trigger: { player: "phaseDrawBegin1" },
		forced: true,
		async content(e, t, p) {
			const n =
				Number(p.isMaxHandcard()) +
				Number(p.isMaxHp()) +
				Number(game.filterPlayer().every(o => game.countPlayer(x => ally(p, x)) >= game.countPlayer(x => ally(o, x))));
			if (n) {
				const count = Math.min(n, p.countDiscardableCards(p, "he"));
				if (count) await p.chooseToDiscard("he", count, true);
			} else {
				p.skip("phaseUse");
				p.skip("phaseDiscard");
			}
		},
		group: "gz_bc_zhangding_draw",
		subSkill: {
			draw: {
				trigger: { player: "phaseDrawBegin2" },
				forced: true,
				silent: true,
				filter: (e, p) => !e.numFixed && p.hasSkill("gz_bc_zhangding"),
				async content(e, t) {
					t.num += 3;
				},
			},
		},
	},
	tongjun: {
		trigger: { global: "dying" },
		filter: (e, p) => e.player !== p && e.player.isMajor() && e.player.countCards("h") && p.countCards("h"),
		async cost(e, t, p) {
			e.result = await p.chooseCard("恸君：交换一张手牌", "h").set("ai", jinAI.pickMaterial).forResult();
		},
		async content(e, t, p) {
			const cards = (await p.choosePlayerCard(t.player, "h", true).forResult()).cards;
			await p.swapHandcards(t.player, e.cards, cards);
		},
	},
	guanwei: {
		scoreCard(card) {
			return supportCost(card, get.player(), get.event().scoreSource, get.suit(card, get.player()) === get.event().scoreSuit ? 9 : 6);
		},
		scoreControl() {
			return xia.guanweiPhase(get.event().scoreSource, get.player());
		},
		trigger: { global: "phaseUseEnd" },
		usable: 1,
		filter: (e, p) => suits(e).length > 1 && new Set(suits(e)).size === 1 && p.countDiscardableCards(p, "he"),
		async cost(e, t, p) {
			const suit = suits(t)[0];
			e.result = await p.chooseToDiscard("观微：弃置一张牌", "he")
				.set("scoreSource", t.player).set("scoreSuit", suit)
				.set("ai", card => lib.skill.gz_bc_guanwei.scoreCard(card))
				.forResult();
		},
		async content(e, t, p) {
			const same = get.suit(e.cards[0]) === suits(t)[0];
			let phases = ["phaseDraw", "phaseUse"];
			if (!same) {
				const x = t.player;
				const index = await p.chooseControl("摸牌阶段", "出牌阶段").set("prompt", "观微")
					.set("scoreSource", p)
					.set("ai", () => lib.skill.gz_bc_guanwei.scoreControl()).forResult("index");
				phases = [phases[index]];
			}
			const parent = t.getParent("phase");
			if (parent?.phaseList) parent.phaseList.splice(parent.num + 1, 0, ...phases.map(n => n + "|gz_bc_guanwei"));
			else for (const phase of phases) await t.player[phase]();
		},
	},
	gongqing: {
		trigger: { source: "damageBegin1" },
		forced: true,
		firstDo: true,
		priority: 100,
		async content(e, t) {
			let n = t.num;
			// 仅保护本次伤害，保留增伤和防伤技能的其他结算。
			Object.defineProperty(t, "num", {
				configurable: true,
				enumerable: true,
				get: () => n,
				set: value => {
					if (value > n) n = value;
				},
			});
			t.cancel = () => {};
		},
	},
	fenao: {
		check: xia.convertHand,
		trigger: { player: "damageEnd" },
		filter: (e, p) => p.countCards("h") > 0 && p.countCards("h") <= p.maxHp,
		async content(e, t, p) {
			await p.showHandcards();
			p.addTempSkill("gz_bc_fenao_cards", { player: "phaseAfter" });
			p.addGaintag(p.getCards("h"), "gz_bc_fenao");
		},
		subSkill: {
			cards: {
				charlotte: true,
				onremove: p => p.removeGaintag("gz_bc_fenao"),
				mod: {
					cardname(c) {
						if (c.hasGaintag?.("gz_bc_fenao")) return "wuzhong";
					},
				},
			},
		},
	},
	jincai: {
		scoreTarget(x) {
			return xia.extraTrick(get.player(), x, get.event().scoreCard);
		},
		scoreActivation() {
			return xia.refuseTrick(get.event().scoreSource, get.player(), get.event().scoreCard);
		},
		trigger: { player: "useCard2" },
		filter: (e, p) =>
			get.type(e.card) === "trick" && alone(e) && !used(p, "gz_bc_jincai_used", get.color(e.card)) && bonusTarget(e, p).length,
		async cost(e, t, p) {
			e.result = await p
				.chooseTarget("矜才：增加一名目标", (_, p, x) => get.event().options.includes(x))
				.set("options", bonusTarget(t, p))
				.set("scoreCard", t.card)
				.set("ai", x => lib.skill.gz_bc_jincai.scoreTarget(x))
				.forResult();
		},
		async content(e, t, p) {
			const x = e.targets[0];
			remember(p, "gz_bc_jincai_used", get.color(t.card));
			t.targets.add(x);
			if (
				x.countCards("h") &&
				x.countDiscardableCards(x, "h") === x.countCards("h") &&
				(await x.chooseBool("矜才：弃置所有手牌取消自己作为额外目标并令彭羕失去体力？")
					.set("scoreSource", p).set("scoreCard", t.card)
					.set("ai", () => lib.skill.gz_bc_jincai.scoreActivation()).forResultBool())
			) {
				await x.discard(x.getCards("h"));
				t.targets.remove(x);
				await p.loseHp();
			}
		},
		subSkill: { used: record },
	},
	zhongjue: {
		discardScore(card) {
			return plannedDiscard(card, () => {
				const p = get.player();
				return discardPlan(p, options => {
					// 至少弃一张。额外支付只用低价牌或防止致死所必需的牌。
					const required = Math.max(1, get.event().incomingDamage - p.hp + 1);
					return options.slice(0, Math.max(1, get.event().incomingDamage)).filter(({ cost }, i) => i < required || cost < 6);
				});
			});
		},
		trigger: { player: "damageBegin4" },
		forced: true,
		filter: (e, p) => (p.isLinked() || p.isTurnedOver()) && p.countDiscardableCards(p, "he"),
		async content(e, t, p) {
			const r = await p.chooseToDiscard("he", [1, Infinity], true).set("incomingDamage", t.num).set("ai", card => lib.skill.gz_bc_zhongjue.discardScore(card)).forResult();
			t.num = Math.max(0, t.num - (r.cards?.length || 0));
			if (!p.countCards("h") || p.hp === 1) {
				if (p.isLinked()) await p.link(false);
				if (p.isTurnedOver()) await p.turnOver(false);
			}
		},
	},
	siju: {
		enable: "phaseUse",
		filter: (e, p) => !p.isTurnedOver() && tricks().some(n => p.hasUseTarget(virtual(n))),
		chooseButton: {
			dialog(e, p) {
				return ui.create.dialog(
					"死拒",
					[
						tricks()
							.filter(n => p.hasUseTarget(virtual(n)))
							.map(n => ["锦囊", "", n]),
						"vcard",
					],
					"hidden"
				);
			},
			check: jinAI.deathTrick,
			backup(l) {
				return {
					selectCard: -1,
					filterCard: () => false,
					viewAs: virtual(l[0][2]),
					async precontent(e, t, p) {
						await p.turnOver(true);
					},
				};
			},
		},
		group: "gz_bc_siju_hit",
		subSkill: {
			hit: {
				trigger: { player: "useCard1" },
				forced: true,
				filter: (e, p) => e.skill === "gz_bc_siju_backup" && !game.hasPlayer(x => x !== p && ally(p, x)),
				async content(e, t) {
					t.directHit.addArray(game.players);
				},
			},
		},
		ai: { order: 7, result: { player: 1 } },
	},

	shujian: {
		scoreCard(card) {
			return supportCost(card, get.player(), get.event().scoreX, get.event().scoreBenefit);
		},
		scoreHealingCard(card) {
			if (!get.event().scoreSource.isDamaged()) return -1;
			return supportCost(card, get.player(), get.event().scoreSource, get.event().scoreSource.hp === 1 ? 7 : 5);
		},
		trigger: { global: "useCardToPlayered" },
		usable: 3,
		filter(e, p) {
			if (!e.isFirstTarget || e.player !== _status.currentPhase || get.type(e.card) === "equip" || !p.countDiscardableCards(p, "he"))
				return false;
			const uses = e.player.getHistory("useCard", u => get.type(u.card) !== "equip");
			return uses[uses.indexOf(e.getParent()) - 1]?.targets?.some(x => e.targets.includes(x));
		},
		async cost(e, t, p) {
			const x = t.player;
			const benefit = x === p ? 5 : x.countCards("h") < 2 ? 6 : 4;
			e.result = await p.chooseToDiscard("数荐：弃置一张牌令其摸牌", "he")
				.set("scoreX", x).set("scoreBenefit", benefit)
				.set("ai", card => lib.skill.gz_bc_shujian.scoreCard(card)).forResult();
		},
		async content(e, t, p) {
			const x = t.player;
			await x.draw();
			if (
				p.getHistory("useSkill", u => u.skill === "gz_bc_shujian").length === 3 &&
				p !== x &&
				x.countCards("he") >= 3 &&
				(await x.chooseToGive(p, 3, "he", "数荐：交给苏飞三张牌并令其回复体力？")
					.set("scoreSource", p)
					.set("ai", card => lib.skill.gz_bc_shujian.scoreHealingCard(card)).forResultBool())
			)
				await p.recover();
		},
	},
	luyi: {
		enable: "phaseUse",
		usable: 1,
		position: "h",
		filterCard: c => get.type(c) !== "basic",
		discard: false,
		lose: false,
		delay: false,
		selectTarget: 2,
		multitarget: true,
		filterTarget(c, p, t) {
			return ui.selected.targets.length
				? ui.selected.targets[0].canCompare(t)
				: t.countCards("h") && game.hasPlayer(o => t.canCompare(o));
		},
		async content(e, t, p) {
			const [a, b] = e.targets;
			await p.showCards(e.cards);
			const r = await a.chooseToCompare(b).forResult();
			const winner = r.winner;
			if (winner && winner !== p && p.getCards("h").includes(e.cards[0])) await p.give(e.cards, winner);
		},
		check: jinAI.comparePrize,
		ai: { order: 6, result: { target: (p, t) => t === p ? 1 : -0.5 } },
	},
	pofu: {
		enable: "chooseToUse",
		position: "hes",
		filterCard(c, p) {
			const name = get.name(c, p);
			if (!["shan", "wuxie"].includes(name)) return false;
			const u = get.event();
			return u._backup?.filterCard?.(virtual(name === "shan" ? "wuxie" : "shan"), p, u) ?? false;
		},
		viewAs(cards, p) {
			if (!cards?.length) return null;
			return { name: get.name(cards[0], p) === "shan" ? "wuxie" : "shan" };
		},
		hiddenCard: (p, n) => ["shan", "wuxie"].includes(n) && p.countCards("hes", n === "shan" ? "wuxie" : "shan") > 0,
		group: "gz_bc_pofu_after",
		subSkill: {
			after: {
				trigger: { player: "useCardAfter" },
				forced: true,
				filter: (e, p) => e.skill === "gz_bc_pofu" && alone(e.getParent("useCard")) && e.getParent("useCard").targets[0] === p,
				async content(e, t, p) {
					const cards = t.getParent("useCard").cards.filterInD();
					if (cards.length && (!_status.currentPhase || (await select(p, "破伏", ["获得目标牌", "造成伤害"])) === "获得目标牌"))
						await p.gain(cards, "gain2");
					else if (_status.currentPhase?.isIn()) await _status.currentPhase.damage(p);
				},
			},
		},
	},
	youyou: {
		trigger: { target: "useCardToTargeted" },
		forced: true,
		filter: (e, p) =>
			_status.currentPhase !== p &&
			trick(e.card) &&
			game.getGlobalHistory("useCard", u => trick(u.card) && u.targets.includes(p)).length === 2,
		async content(e, t, p) {
			t.getParent().excluded.add(p);
			await p.draw();
			leave(p);
		},
	},
	huhu: {
		check: (_e, p) => p.countCards("h", "tao") === 0 || p.hp < 0,
		trigger: { player: "dying" },
		limited: true,
		skillAnimation: true,
		filter: (e, p) => p.countCards("hej"),
		async content(e, t, p) {
			p.awakenSkill("gz_bc_huhu");
			const cards = p.getCards("hej");
			await p.addToExpansion(cards, p, "give").gaintag.add("gz_bc_huhu_store");
			p.addTempSkill("gz_bc_huhu_store", turn);
		},
		subSkill: {
			store: {
				charlotte: true,
				global: "gz_bc_huhu_wine",
				intro: { content: "expansion", markcount: "expansion" },
				onremove(p) {
					const cards = p.getExpansions("gz_bc_huhu_store");
					if (cards.length) p.gain(cards, "gain2");
				},
			},
			wine: {
				enable: "chooseToUse",
				filter: (e, p) =>
					e.dying === p && e.filterCard(virtual("jiu"), p, e) && game.hasPlayer(x => x.getExpansions("gz_bc_huhu_store").length),
				chooseButton: {
					dialog() {
						return ui.create.dialog(
							"忽忽",
							game.filterPlayer().flatMap(o => o.getExpansions("gz_bc_huhu_store")),
							"hidden"
						);
					},
					backup(l) {
						return {
							selectCard: -1,
							filterCard: () => false,
							viewAs: { name: "jiu" },
							async precontent(e) {
								e.result.cards = l;
								e.result.card.cards = l;
							},
						};
					},
				},
				ai: { save: true, result: { player: 1 } },
			},
		},
	},
	bingjie: {
		scoreOrder() {
			const event = get.event().getParent();
			return xia.executeOrder(event.source, event.player, event, event.orderCard) ? 0 : 1;
		},
		trigger: { player: "phaseJieshuBegin" },
		async content(e, t, p) {
			const j = await p.chooseJunlingFor(p).forResult();
			if (!(await order(p, p, j))) return;
			p.addTempSkill("gz_bc_bingjie_order", { player: "phaseBegin" });
			p.storage.gz_bc_bingjie_order = j;
		},
		subSkill: {
			order: {
				...record,
				trigger: { target: "useCardToTarget" },
				forced: true,
				usable: 1,
				filter: (e, p) => e.player !== p && damage(e.card),
				async content(e, t, p) {
					if (!(await order(p, t.player, p.storage.gz_bc_bingjie_order, t.card))) t.getParent().excluded.add(p);
				},
			},
		},
	},
	xuchuan: {
		scoreButton(b) {
			return friend(createDecisionContext(get.player(), get, game.players), get.event().scoreSource.playerid) ? get.event().scoreSource.getUseValue(b.link) : -1;
		},
		trigger: { global: "phaseDiscardEnd" },
		filter: e => losses(e, e.player).some(c => e.player.hasUseTarget(c)),
		async cost(e, t, p) {
			const { bool, links } = await p
				.chooseButton(["续传：选择一张可使用的弃牌", losses(t, t.player).filter(c => t.player.hasUseTarget(c))])
				.set("scoreSource", t.player)
				.set("ai", b => lib.skill.gz_bc_xuchuan.scoreButton(b))
				.forResult();
			e.result = bool && links?.length ? { bool: true, cost_data: links[0] } : { bool: false };
		},
		async content(e, t) {
			const card = e.cost_data;
			if (t.player.isIn() && get.position(card) === "d" && t.player.hasUseTarget(card)) await t.player.chooseUseTarget(card);
		},
	},
	jixian: {
		legalTarget(_, p, x) {
			return x !== p && qualify(p, x) > 0 && p.canUse(sha(), x, false);
		},
		scoreTarget(x) {
			return xia.rush(get.event().scoreSource, x, qualify(get.event().scoreSource, x));
		},
		trigger: { player: "phaseUseBegin" },
		async cost(e, t, p) {
			e.result = await p
				.chooseTarget("急陷：选择一名角色", (_, p, x) => lib.skill.gz_bc_jixian.legalTarget(_, p, x))
				.set("scoreSource", p)
				.set("ai", x => lib.skill.gz_bc_jixian.scoreTarget(x))
				.forResult();
		},
		async content(e, t, p) {
			const o = e.targets[0];
			await p.draw(qualify(p, o));
			const use = p.useCard(sha(), o, false);
			await use;
			if (!hit(o, use.card)) await p.loseHp();
		},
	},
	liuzhuan: {
		scoreButton() {
			return xia.collect(get.player(), coins(get.player()).length);
		},
		scoreTarget(x) {
			return x === get.player() ? 10 : createDecisionContext(get.player(), get, game.players).attitude(x.playerid);
		},
		...mark,
		marktext: "币",
		trigger: { global: ["loseAfter", "loseAsyncAfter"] },
		filter: e => diamonds(e).length,
		async cost(e, t, p) {
			const { bool, links } = await p.chooseButton(["流转：选择作为币的方片牌", diamonds(t)], [1, Infinity])
				.set("ai", () => lib.skill.gz_bc_liuzhuan.scoreButton()).forResult();
			e.result = bool && links?.length ? { bool: true, cost_data: links } : { bool: false };
		},
		async content(e, t, p) {
			const cards = e.cost_data.filterInD("d");
			if (cards.length) await p.addToExpansion(cards, "gain2").gaintag.add("gz_bc_liuzhuan");
		},
		group: "gz_bc_liuzhuan_use",
		subSkill: {
			use: {
				forced: true,
				trigger: { player: "phaseJieshuBegin" },
				filter: (e, p) => coins(p).length,
				async content(e, t, p) {
					const n = coins(p).length;
					await p.loseToDiscardpile(coins(p));
					const card = virtual("wuzhong");
					const list = game.filterPlayer(x => lib.filter.targetEnabled2(card, p, x));
					if (list.length < n) return;
					const { targets } = await p
						.chooseTarget("流转：选择" + n + "名目标", n, true, (_, p, x) => get.event().options.includes(x))
						.set("ai", x => lib.skill.gz_bc_liuzhuan.scoreTarget(x))
						.set("options", list)
						.forResult();
					if (targets) await p.useCard(card, targets);
				},
			},
		},
	},
	langji: {
		locked: true,
		mod: {
			globalFrom(p, t, n) {
				if (!targetCount(p)) return n + 1;
			},
			globalTo(p, t, n) {
				if (!targetCount(t)) return n + 1;
			},
		},
	},
	xishe: {
		scoreCard(card) {
			if (!enemy(createDecisionContext(get.player(), get, game.players), get.event().scoreX.playerid) || get.damageEffect(get.event().scoreX, get.player(), get.player()) <= 0) return -1;
			const direct = get.event().scoreX.hp < get.player().hp;
			if (xia.blocked(get.event().scoreX) || get.effect(get.event().scoreX, sha(), get.player(), get.player()) <= 0) return -1;
			const benefit = direct && get.event().scoreX.hp === 1 ? 10 : direct ? 6 : 4;
			return benefit - get.value(card, get.player());
		},
		trigger: { global: "phaseZhunbeiBegin" },
		direct: true,
		filter: (e, p) => e.player !== p && p.countDiscardableCards(p, "e") && p.canUse(sha(), e.player, false),
		async content(e, t, p) {
			const x = t.player;
			while (x.isIn() && p.isIn() && p.countDiscardableCards(p, "e") && p.canUse(sha(), x, false)) {
				const fire = await p.chooseToDiscard("袭射：弃置装备区的一张牌并使用杀", "e")
					.set("scoreX", x)
					.set("ai", card => lib.skill.gz_bc_xishe.scoreCard(card)).forResultBool();
				if (!fire) break;
				p.logSkill(e.name, x);
				const u = p.useCard(sha(), x, false);
				if (x.hp < p.hp) u.directHit = game.players.slice();
				await u;
				if (x.isDead() && x.getHistory("damage").some(d => d.card === u.card && d.source === p)) {
					await p.mayChangeVice(true, "hidden");
					break;
				}
			}
		},
	},
	fuji: {
		check: (_e, p) => jinAI.keepHand(p),
		trigger: { player: "phaseZhunbeiBegin" },
		async content(e, t, p) {
			await p.draw(2);
			const c = { ...virtual("zhujinqiyuan"), cardtags: ["yingbian_zhuzhan", "yingbian_add"] };
			if (p.hasUseTarget(c)) await p.chooseUseTarget(c, true);
			p.addSkill("gz_bc_fuji_limit");
			p.addMark("gz_bc_fuji_limit", 1, false);
		},
		subSkill: {
			limit: {
				charlotte: true,
				marktext: "福",
				intro: { content: "手牌上限减#" },
				mod: {
					maxHandcard(p, n) {
						return n - p.countMark("gz_bc_fuji_limit");
					},
				},
			},
		},
	},
	huomai: {
		...mark,
		marktext: "祸",
		trigger: { target: "useCardToTarget", player: ["recoverEnd", "phaseJieshuBegin"], source: "damageSource" },
		forced: true,
		filter(e, p) {
			if (e.name === "useCardToTarget") return e.card.name === "sha" && p.countCards("he");
			if (e.name === "phaseJieshu") return huos(p).length > p.countCards("h") && p.canRemoveCharacter();
			return huos(p).length > 0;
		},
		async content(e, t, p) {
			if (t.name === "useCardToTarget") {
				const { cards } = await p.chooseCard("祸埋：将一张牌置为祸", "he", true).forResult();
				if (!cards?.length) return;
				await p.addToExpansion(cards, p, "give").gaintag.add("gz_bc_huomai");
				t.getParent().excluded.add(p);
			} else if (t.name === "phaseJieshu") {
				const i = [p.name1, p.name2].indexOf("gz_bc_yangyanyangzhi");
				if (i >= 0) await p.removeCharacter(i);
			} else {
				const { links } = await p.chooseButton(["祸埋：移去一张祸", huos(p)], true).forResult();
				if (links) await p.loseToDiscardpile(links);
			}
		},
	},
	zhefu: {
		scoreTarget(x) {
			return jinAI.retaliate(get.player(), x);
		},
		trigger: { player: ["useCardAfter", "respondAfter"] },
		filter: (e, p) => p !== _status.currentPhase && get.type(e.card) === "basic" && !_status.dying.length,
		async cost(e, t, p) {
			e.result = await p.chooseTarget("哲妇：选择体力值不小于你的角色", (_, p, x) => x.hp >= p.hp).set("ai", x => lib.skill.gz_bc_zhefu.scoreTarget(x)).forResult();
		},
		async content(e, t, p) {
			const x = e.targets[0];
			if (
				!(await x
					.chooseToDiscard("哲妇：弃置一张" + get.translation(t.card.name) + "，否则受到伤害", "he", { name: t.card.name })
					.forResultBool())
			)
				await x.damage(p);
		},
	},
	yidu: {
		legalTarget(_card, _player, target) {
			return unhurtTarget(get.event().yiduUse, target);
		},
		trigger: { player: "useCardAfter" },
		filter(event) {
			return get.tag(event.card, "damage") && event.targets?.some(target => unhurtTarget(event, target));
		},
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget(
				"遗毒：展示一名未受此牌伤害的目标的一至两张手牌",
				(_card, _player, target) => lib.skill.gz_bc_yidu.legalTarget(_card, _player, target)
			).set("yiduUse", trigger).set("ai", target => -get.attitude(get.player(), target)).forResult();
		},
		async content(event, trigger, player) {
			const [target] = event.targets;
			if (!unhurtTarget(trigger, target)) return;
			const canTakePair = isEnemy(player, target) && (target.countCards("h") > 2 ||
				(!target.hasSkill("gz_kongcheng") && !target.hasSkillTag("noh")));
			const { cards } = await player.choosePlayerCard(target, "h", [1, 2], true)
				.set("prompt", "遗毒：选择要展示的手牌")
				.set("scoreTarget", target).set("scoreCanTakePair", canTakePair)
				.set("ai", button => {
					const [first] = ui.selected.buttons;
					if (!get.event().scoreCanTakePair || button.classList.contains("blank")) return first ? 0 : 1;
					const color = get.color(button.link, get.event().scoreTarget);
					if (color !== "red" && color !== "black") return first ? 0 : 1;
					// 只匹配此窗口能看见牌面的按钮。已记住的暗手不一定能对应到按钮。
					const matches = other => other !== button && !other.classList.contains("blank") &&
						get.color(other.link, get.event().scoreTarget) === color;
					if (first) return matches(first) ? 1 : 0;
					return get.event().dialog.buttons.some(matches) ? 2 : 1;
				}).forResult();
			if (!cards?.length) return;
			await target.showCards(cards, get.translation(player) + "发动了【遗毒】");
			const color = get.color(cards[0], target);
			if (cards.every(card => get.color(card, target) === color)) {
				const held = cards.filter(card => target.getCards("h").includes(card));
				if (held.length && target.isIn()) await target.discard(held, player);
			}
		},
	},
};
function diamonds(e) {
	if (e.type !== "discard" || e.getlx === false) return [];
	return (e.cards2 || e.cards || []).filterInD("d").filter(c => get.suit(c) === "diamond");
}

// 按使用事件区分同名牌、转化牌和追加目标。伤害源变化不改变本次用牌的归属。
function unhurtTarget(use, target) {
	return use.targets.includes(target) && target.isIn() && target.countCards("h") > 0 &&
		!target.getHistory("damage", damage => damage.getParent("useCard") === use).length;
}

const voices = {
	xuelu: ["skill/twmutao1.mp3", "skill/twmutao2.mp3"],
	juyi_shu: ["skill/dctingxian1.mp3", "skill/dctingxian2.mp3"],
	yingshou: ["skill/dcbenshi1.mp3", "skill/dcbenshi2.mp3"],
	zhongyi: ["skill/fenyin1.mp3", "skill/fenyin2.mp3"],
	kanzhen: ["skill/zishou1.mp3", "skill/zishou2.mp3"],
	pianan: ["skill/zongshi1.mp3", "skill/zongshi2.mp3"],
	baolie: ["skill/gzbaolie1.mp3", "skill/gzbaolie2.mp3"],
	guangao: ["skill/olguangao1.mp3", "skill/olguangao2.mp3"],
	shicai: ["skill/gzshicai1.mp3", "skill/gzshicai2.mp3"],
	chenglve: ["skill/gzchenglve1.mp3", "skill/gzchenglve2.mp3"],
	zhangding: ["skill/xunde1.mp3", "skill/xunde2.mp3"],
	tongjun: ["skill/chenjie1.mp3", "skill/chenjie2.mp3"],
	guanwei: ["skill/xinfu_guanwei1.mp3", "skill/xinfu_guanwei2.mp3"],
	gongqing: ["skill/xinfu_gongqing1.mp3", "skill/xinfu_gongqing2.mp3"],
	fenao: ["skill/spdaming1.mp3", "skill/spdaming2.mp3"],
	jincai: ["skill/spxiaoni1.mp3", "skill/spxiaoni2.mp3"],
	shujian: ["skill/shuojian1.mp3", "skill/shuojian2.mp3"],
	luyi: ["skill/dczhijue1.mp3", "skill/dczhijue2.mp3"],
	pofu: ["skill/dcweiwei1.mp3", "skill/dcweiwei2.mp3"],
	youyou: ["skill/mpjiusong1.mp3", "skill/mpjiusong2.mp3"],
	huhu: ["skill/mpmaotao1.mp3", "skill/mpmaotao2.mp3"],
	jixian: ["skill/jixian1.mp3", "skill/jixian2.mp3"],
	liuzhuan: ["skill/dcliuzhuan1.mp3", "skill/dcliuzhuan2.mp3"],
	langji: ["skill/dczhubi1.mp3", "skill/dczhubi2.mp3"],
	xishe: ["skill/gzxishe1.mp3", "skill/gzxishe2.mp3"],
	zhefu: ["skill/zhefu1.mp3", "skill/zhefu2.mp3"],
};
export default Object.fromEntries(Object.entries(skills).map(([key, info]) => ["gz_bc_" + key, { ...info, audio: voices[key] ?? false }]));
