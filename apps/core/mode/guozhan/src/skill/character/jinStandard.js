import { isAlly } from "../../ai/queries.js";
import { lib, game, get, ui, _status } from "noname";
import {
	aidCost, bloodCost, chengliuOrder, chengliuTarget, conscriptionTarget, contestTarget, counterCost, deflectCost, extraUseTarget, levyCard, levyTarget, linkedTarget,
} from "./jinStandardAI.js";

const same = (a, b) => a === b || (!!b && a.isFriendOf(b));
const shown = p => [p.name1, p.name2].filter((id, i) =>
	id && !p.isUnseen(i) && !id.startsWith("gz_shibing")
).length;
const prefix = "gz_hanjin_jin_";
const limited = { limited: true, skillAnimation: true, animationColor: "thunder" };
const active = { enable: "phaseUse", usable: 1, ai: { order: 7, result: { player: 1 } } };
const targeted = (score, perspective = "target") => ({ ...active, ai: { order: active.ai.order, result: { [perspective]: score } } });
const record = { charlotte: true, onremove: true };
function damageBy(use) {
	// changeHp 中是体力变动事件。按本次使用查找实际受伤者，包含死亡者并排除嵌套用牌。
	return game.filterPlayer2().flatMap(x => x.getHistory("damage", d =>
		d.num > 0 && d.card === use.card && d.getParent("useCard") === use
	));
}

const moveable = (c, p) => p.canEquip(c, false);
const suit = c => get.suit(c, false);
const canDiscardHand = p => p.countCards("h") > 0 && p.countDiscardableCards(p, "h") === p.countCards("h");
const suits = ["heart", "spade", "club", "diamond"];

function canDiscardShunliu(player, target) {
	return target.isIn() && target.countDiscardableCards(player, "he") > 0;
}

function canIceSlash(p, target) {
	return target.countCards("h") > p.countCards("h") && p.countCards("h") > 0 && p.canUse({ name: "sha", nature: "ice" }, target, false);
}

async function give(p, target, n) {
	if (p === target || !target.isIn() || n < 1 || !p.countCards("he")) return;
	const cards = await p.chooseCard("he", Math.min(n, p.countCards("he")), true, "交给" + get.translation(target) + "牌").forResultCards();
	if (cards?.length) await p.give(cards, target);
}

async function drawOrDiscard(p, value) {
	const targets = await p.chooseTarget(get.translation(value) + "：选择其他角色弃置其一张牌，或取消摸一张牌", (_, p, t) => p !== t && t.countDiscardableCards(p, "he")).set("ai", t => -get.attitude(get.player(), t)).forResultTargets();
	if (targets?.length) await p.discardPlayerCard(targets[0], "he", true);
	else await p.draw();
}

function restrictSuit(p, key, value, end) {
	p.addTempSkill(key, end);
	p.markAuto(key, [value]);
}

// 普通自弃没有 discarder，只有明确的 discard 父事件可以回退给本人。
// discardMultiple 的各张 lose 不单独计数，统一在 loseAsyncAfter 取整批。
function discardActor(event) {
	if (event.type !== "discard" || event.getlx === false) return;
	if (event.discarder) return event.discarder;
	const parent = event.getParent();
	if (parent?.name === "discard" && !parent.notBySelf) return parent.player;
}

function duelZones(p) {
	return ["h", "e", "j"].filter(pos => p.countCards(pos) && p.countCards(pos) === p.countDiscardableCards(p, pos));
}

function sacrificialSkills(player) {
	// 第二个参数排除装备栏技能。临时授予的武将技能可以支付，规则/记录技能不能支付。
	return player.getSkills(null, false).filter(key => {
		const info = lib.skill[key];
		return info && key !== "gz_hanjin_jin_ejue" && !info.charlotte && !info.ruleSkill && !info.equipSkill;
	});
}

// 实体牌表每张牌只有一个印刷条目。首项沿用原生应变，附加项逐一重查条件，
// 避免将所有条件和所有效果混入同一组 cardtags。
function appendAdaptation(use, condition, effect, label) {
	if (!get.is.yingbian(use.card)) {
		use.card.cardtags = [...(use.card.cardtags || []), "yingbian_" + condition, "yingbian_" + effect];
		return;
	}
	use.jinAdaptations ??= [];
	use.jinAdaptations.push({ condition, effect, label });
}

function naturalCondition(use, condition) {
	return lib.yingbian.condition.simple.get(condition)?.(use) || false;
}

function pendingAdaptations(use) {
	const pending = (use.jinAdaptations || []).filter(item => !item.paid && !naturalCondition(use, item.condition));
	const original = !use.forceYingbian && !get.simpleYingbianConditions(use.card).some(key => naturalCondition(use, key));
	if (original) pending.unshift({ label: "原牌应变" });
	return pending;
}

async function grantAdaptation(use) {
	const pending = pendingAdaptations(use);
	if (!pending.length) return;
	const index = pending.length === 1 ? 0 : (await use.player.chooseControl(pending.map(item => item.label))
		.set("prompt", "通法：选择本次无视条件的应变效果").forResult()).index;
	const selected = pending[index];
	if (selected?.condition) selected.paid = true;
	else if (selected) use.forceYingbian = true;
}

const skills = {
	_hanjin_jin_adaptation: {
		ruleSkill: true, charlotte: true, forced: true, popup: false,
		trigger: { player: "useCard2" }, firstDo: true,
		filter: e => e.jinAdaptations?.length,
		async content(e, t) {
			for (const item of t.jinAdaptations) {
				const assist = lib.yingbian.condition.complex.get(item.condition);
				let ok = item.paid || naturalCondition(t, item.condition);
				if (!ok && assist) ok = (await assist(t).forResult())?.bool;
				if (!ok) continue;
				t.card.yingbian = true;
				await game.yingbianEffect(t, lib.yingbian.effect.get(item.effect));
			}
		},
	},
	_hanjin_thunder: {
		ruleSkill: true, charlotte: true, forced: true, popup: false,
		trigger: { global: "damageBegin1" },
		filter: e => e.card && e.getParent("useCard")?.hanjinThunder && e.getParent("useCard").card === e.card,
		async content(e, t) { game.setNature(t, "thunder"); },
	},
	chuitong: {
		trigger: { global: "dying" },
		filter: (e, p) => e.player !== p && e.player.hasCard(c => moveable(c, p), "e"),
		async content(e, t, p) {
			const [card] = await p.choosePlayerCard(t.player, "e", true).set("filterButton", b => get.player().canEquip(b.link, false)).forResultCards() || [];
			if (card && t.player.getCards("e").includes(card) && moveable(card, p)) await p.equip(card);
		},
	},
	xingtu: {
		trigger: { global: "phaseEnd" },
		filter: () => game.hasPlayer2(p => p.hasHistory("useCard", u => get.is.yingbian(u.card) || u.card.yingbian)),
		async content(e, t, p) {
			const result = await p.chooseCardTarget({
				prompt: "兴图：将装备牌当桃使用，或取消摸一张牌",
				position: "hes", filterCard: c => get.type(c) === "equip",
				filterTarget: (c, p, x) => {
					const peach = get.autoViewAs({ name: "tao" }, [c]);
					return x.isDamaged() && lib.filter.cardEnabled(peach, p) && lib.filter.targetEnabled2(peach, p, x);
				},
				ai1: c => 5 - get.value(c), ai2: x => get.attitude(get.player(), x),
			}).forResult();
			if (result.bool) await p.useCard({ name: "tao" }, result.cards, result.targets);
			else await p.draw();
		},
	},
	tairan: {
		trigger: { player: "phaseUseBegin" },
		async content(e, t, p) {
			const choices = Array.from({ length: p.hp + 1 }, (_, n) => String(n));
			const loss = (await p.chooseControl(choices).set("prompt", "泰然：失去多少点体力？").set("ai", () => Number(get.player().hp > 2)).forResult()).index;
			if (loss > 0) await p.loseHp(loss);
			if (!p.isIn()) return;
			const n = p.getDamagedHp();
			const cards = n && p.countDiscardableCards(p, "he") ? await p.chooseToDiscard("he", [1, n], "泰然：可弃置至多" + n + "张牌").forResultCards() : [];
			const count = cards?.length || 0;
			if (!count && !loss) return;
			// 一次发动保留一条记录。中断整个回合时不挪到下一个回合补结算。
			const turn = t.getParent("phase");
			p.when(["phaseEnd", "phaseAfter"]).filter(u => u === turn).step(async (event, trigger) => {
				if (event.triggername === "phaseAfter") return;
				if (loss) await p.recover(loss);
				if (count && p.isIn()) await p.draw(count);
			});
		},
	},
	yimie: {
		...limited,
		trigger: { source: "damageBegin1" },
		filter: (e, p) => e.player.hp >= p.hp,
		check: (e, p) => get.attitude(p, e.player) < 0,
		async content(e, t, p) {
			p.awakenSkill(e.name);
			t.num *= 2;
		},
	},
	zhaoran: {
		trigger: { player: "phaseUseBegin" },
		async content(e, t, p) {
			p.addTempSkill("gz_hanjin_jin_open", { player: "phaseUseAfter", global: "phaseAfter" });
			if (p.countCards("h")) await p.showHandcards();
		},
	},
	open: {
		...record,
		ai: { viewedHandcard: true },
		mod: { aiViewHandcard() { return true; } },
		trigger: { player: ["loseAfter", "gainAfter"], global: ["equipAfter", "addJudgeAfter", "loseAsyncAfter", "addToExpansionAfter"] },
		forced: true, popup: false,
		filter: (e, p) => e.getl(p)?.hs.length || e.getg?.(p)?.length,
		async content(e, t, p) {
			const gained = t.getg?.(p)?.filter(c => p.getCards("h").includes(c));
			if (gained?.length) await p.showCards(gained);
			// 一次移动只取一个花色快照。结算第一项时摸回的牌不能取消同批的后续机会。
			const lost = new Set(t.getl(p)?.hs.map(suit) || []);
			const values = [...lost].filter(value => suits.includes(value) &&
				!p.getStorage("gz_hanjin_jin_open").includes(value) && !p.countCards("h", { suit: value }));
			if (values.length) p.markAuto("gz_hanjin_jin_open", values);
			for (const value of values) {
				if (p.isIn()) await drawOrDiscard(p, value);
			}
		},
	},
	xiezheng: {
		...limited, enable: "phaseUse", selectTarget: 2, multitarget: true, targetprompt: ["出杀者", "目标"],
		filterTarget(c, p, x) {
			const actor = ui.selected.targets[0];
			return !actor || actor !== x;
		},
		async content(e, t, p) {
			p.awakenSkill(e.name);
			const [actor, target] = e.targets;
			const result = await actor.chooseCard("挟征：将基本牌当杀对" + get.translation(target) + "使用", "hes", (c, o) =>
				get.type(c) === "basic" && o.canUse(get.autoViewAs({ name: "sha" }, [c]), get.event().victim)
			).set("victim", target).set("ai", c => 6 - get.value(c)).forResult();
			if (result.bool) await actor.useCard({ name: "sha" }, result.cards, target);
			else if (actor !== p) {
				if (actor.countCards("h")) await p.gain(actor.getCards("h"), actor, "giveAuto");
				await give(p, actor, actor.hp);
			}
		},
		ai: { order: 8, result: { player: conscriptionTarget } },
	},
	tongfa: {
		trigger: { global: "useCard1" }, direct: true,
		priority: -1,
		filter: (e, p) => same(p, e.player) && get.is.yingbian(e.card) && e.player.countCards("he"),
		async content(e, t, p) {
			const x = t.player;
			let ok;
			if (x === p) {
				const pending = pendingAdaptations(t).length > 0;
				ok = await p.chooseToDiscard("通法：弃置一张牌并无视条件应变", "he")
					.set("scorePending", pending)
					.set("ai", card => get.event().scorePending || get.value(card, get.player()) < 0 ? get.unuseful(card) : 0)
					.forResultBool();
			} else {
				ok = await x.chooseToGive(p, "he", "通法：交给贾充一张牌并无视条件应变").forResultBool();
			}
			if (ok) {
				p.logSkill(e.name);
				await grantAdaptation(t);
			}
		},
	},
	beishi: {
		scoreCard: deflectCost,
		trigger: { target: "useCardToTarget" }, direct: true,
		filter: (e, p) => e.player !== p && e.targets.length === 1 && (e.card.name === "sha" || get.type2(e.card) === "trick") && p.hasCard(c => get.type2(c) === get.type2(e.card), "he"),
		async content(e, t, p) {
			if (!await p.chooseToDiscard("悖弑：弃置同类别牌并取消目标", "he", c => get.type2(c) === get.event().kind).set("kind", get.type2(t.card)).set("use", t).set("ai", c => lib.skill.gz_hanjin_jin_beishi.scoreCard(c)).forResultBool()) return;
			p.logSkill(e.name);
			t.targets.remove(p);
			t.getParent().triggeredTargets2?.remove(p);
			t.untrigger();
			const cards = t.cards.filterInD("od");
			if (cards.length) await p.gain(cards, "gain2");
			p.addTempSkill("gz_hanjin_jin_range");
			const next = p.chooseToUse({ prompt: "悖弑：可以使用一张无距离限制的牌" });
			try {
				await next;
			} finally {
				p.removeSkill("gz_hanjin_jin_range");
			}
			if (!p.hasHistory("sourceDamage", d => d.player === t.player && d.getParent("chooseToUse") === next)) await p.loseHp();
		},
	},
	range: { charlotte: true, mod: { targetInRange() { return true; } } },
	rouke: {
		trigger: { global: "useCard1" }, direct: true,
		filter: (e, p) => e.card.name === "sha" && same(p, e.player) && e.player.getHistory("useCard", u => u.card.name === "sha")[0] === e,
		async content(e, t, p) {
			if (!await t.player.chooseBool("柔克：将此杀改为冰杀？").forResultBool()) return;
			p.logSkill(e.name);
			t.card = new lib.element.VCard(t.card, t.cards);
			game.setNature(t.card, "ice");
			p.when({ global: "useCardAfter" }).filter(u => u === t).step(async () => {
				if (!damageBy(t).length) {
					const targets = await p.chooseTarget("柔克：横置或重置至多两名角色", [1, 2]).set("ai", x => (x.isLinked() ? 1 : -1) * get.attitude(get.player(), x)).forResultTargets();
					for (const x of targets || []) await x.link();
				}
			});
		},
		mod: { maxHandcard(p, n) { return n + game.countPlayer(x => x.isLinked()); } },
	},
	shunliu: {
		viceSkill: true,
		init(p) {
			if (p.name2 && p.checkViceSkill("gz_hanjin_jin_shunliu") && !p.viceChanged) p.removeMaxHp();
		},
		trigger: { source: "damageSource" },
		filter: (e, p) => e.nature && p.checkViceSkill("gz_hanjin_jin_shunliu"),
		check(e, p) {
			return canDiscardShunliu(p, e.player) || game.hasPlayer(x => x.isLinked() && canDiscardShunliu(p, x));
		},
		async content(e, t, p) {
			for (const x of [t.player, ...game.filterPlayer(x => x.isLinked()).sortBySeat()]) {
				if (canDiscardShunliu(p, x)) await p.discardPlayerCard(x, "he", true);
			}
		},
	},
	shiren: {
		legalTarget(_, p, x) {
			return x !== p && (p.identity === "unknown" || x.identity === "unknown" || !same(p, x)) && x.countCards("h");
		},
		trigger: { player: "phaseZhunbeiBegin" }, direct: true,
		async content(e, t, p) {
			const targets = await p.chooseTarget("识人：选择至多三名其他势力角色", [1, 3], (_, p, x) => lib.skill.gz_hanjin_jin_shiren.legalTarget(_, p, x)).set("ai", x => -get.attitude(get.player(), x)).forResultTargets();
			if (!targets?.length) return;
			p.logSkill(e.name, targets);
			const chosen = [];
			for (const x of targets.sortBySeat()) {
				if (!x.isIn() || !x.countCards("h")) continue;
				const [c] = await p.choosePlayerCard(x, "h", true).forResultCards() || [];
				if (c) chosen.push({ x, c });
			}
			for (const item of chosen) {
				const names = lib.inpile.filter(n => lib.card[n]);
				const [link] = await item.x.chooseButton(["识人：声明一个牌名", [names.map(n => [get.type(n), "", n]), "vcard"]], true)
					.set("ai", b => get.player().countCards("h", { name: b.link[2] }) + Math.random()).forResultLinks();
				item.name = link[2];
				game.log(item.x, "声明了", "#y" + get.translation(item.name));
			}
			if (!chosen.length) return;
			const [button] = await p.chooseButton(["识人：选择一张牌", [chosen.map(({ x, name }, i) => [i, get.translation(x) + "：" + get.translation(name)]), "textbutton"]], true).forResultLinks();
			const item = chosen[button];
			if (!item.x.getCards("h").includes(item.c)) return;
			await p.showCards([item.c]);
			if (!item.x.getCards("h").includes(item.c)) return;
			await p.gain(item.c, item.x, "give");
			if (get.name(item.c, false) !== item.name) {
				for (const { x, c } of chosen) if (x.getCards("h").includes(c)) await p.gain(c, x, "giveAuto");
			}
		},
	},
	xuxia: {
		scoreCard: aidCost,
		trigger: { global: "damageEnd" }, usable: 1, direct: true,
		filter: (e, p) => e.player.isIn() && shown(e.player) < shown(p) && p.countCards("he") >= 2,
		async content(e, t, p) {
			if (await p.chooseToGive(t.player, "he", 2, "恤下：交给其两张牌并摸两张牌").set("recipient", t.player).set("ai", c => lib.skill.gz_hanjin_jin_xuxia.scoreCard(c)).forResultBool()) {
				p.logSkill(e.name, t.player);
				await p.draw(2);
			} else p.storage.counttrigger[e.name]--;
		},
	},
	yishi: {
		trigger: { global: ["loseAfter", "loseAsyncAfter"] }, usable: 1,
		filter(e, p) {
			const actor = discardActor(e);
			return actor?.isIn() && same(p, actor) && e.getd().some(c => get.position(c) === "d");
		},
		async content(e, t, p) {
			const actor = discardActor(t);
			const cards = t.getd().filter(c => get.position(c) === "d");
			if (!cards.length) return;
			const [first] = await p.chooseButton(["宜室：交给弃牌者", cards], true).forResultLinks();
			if (!actor.isIn() || get.position(first) !== "d") return;
			await actor.gain(first, "gain2");
			const rest = cards.filter(c => c !== first && get.position(c) === "d");
			if (p.isIn() && rest.length) {
				const [second] = await p.chooseButton(["宜室：获得一张牌", rest], true).forResultLinks();
				if (get.position(second) === "d") await p.gain(second, "gain2");
			}
		},
	},
	shiduo: {
		...targeted(contestTarget, "player"),
		filterTarget: (_, p, x) => p.canCompare(x),
		async content(e, t, p) {
			const x = e.target;
			if ((await p.chooseToCompare(x).forResult()).bool) {
				if (x.countCards("h")) await p.gain(x.getCards("h"), x, "giveAuto");
				const n = Math.floor(p.countCards("h") / 2);
				if (n && x.isIn()) await p.chooseToGive(x, "h", n, true);
			}
		},
	},
	quanbian: {
		trigger: { player: "useCard" },
		filter(e, p) {
			const phase = e.getParent("phaseUse");
			const value = get.suit(e.card);
			return phase?.player === p && suits.includes(value) && p.getHistory("useCard", u =>
				u.getParent("phaseUse") === phase && get.suit(u.card) === value && p.hasHistory("lose", l => l.getParent() === u && l.hs.some(c => u.cards.includes(c)))
			)[0] === e;
		},
		async content(e, t, p) {
			restrictSuit(p, "gz_hanjin_jin_quanbian_ban", get.suit(t.card), { player: "phaseUseAfter", global: "phaseAfter" });
			await p.chooseToGuanxing(3);
			await p.draw();
		},
	},
	quanbian_ban: {
		...record,
		mod: {
			cardEnabled2(c, p) {
				const current = get.event();
				const attempt = current.getParent(evt => evt.name === "chooseToRespond" || evt.name === "chooseToUse", true, true);
				if (attempt?.name === "chooseToRespond") return;
				if (get.position(c) === "h" && p.getStorage("gz_hanjin_jin_quanbian_ban").includes(get.suit(c, p))) return false;
			},
		},
	},
	zhouting: {
		...active, ...limited,
		async content(e, t, p) {
			p.awakenSkill(e.name);
			const limit = game.countPlayer();
			for (let n = 0; n < limit && p.isIn(); n++) {
				const [c] = get.cards(1);
				if (!c) break;
				await game.cardsGotoOrdering([c]);
				await p.showCards([c]);
				if (!p.hasUseTarget(c, true, false)) break;
				if (!await p.chooseUseTarget(c, true, false).forResultBool()) break;
			}
		},
	},
	yingqi: { locked: true },
	shangshi: {
		trigger: { global: "phaseJieshuBegin" },
		filter: (e, p) => p.getDamagedHp() > p.countCards("h") || canIceSlash(p, e.player),
		async content(e, t, p) {
			const draw = p.getDamagedHp() - p.countCards("h");
			if (canIceSlash(p, t.player)) {
				const cards = await p.chooseCard("伤逝：将手牌当冰杀使用", "h", [1, Infinity], draw <= 0).set("scoreDraw", draw).set("ai", c => get.event().scoreDraw > 0 ? -1 : 6 - get.value(c)).forResultCards();
				if (cards?.length) {
					await p.useCard({ name: "sha", nature: "ice" }, cards, t.player, false);
					return;
				}
			}
			if (draw > 0) await p.draw(draw);
		},
	},
	ejue: {
		check(e, p) {
			const target = e.player;
			if (target === p || isAlly(p, target)) return false;
			// 按防具本身的触发条件复核无视防具等公开状态。
			return !(e.num > 0 && target.hasSkill("baiyin_skill") &&
				lib.skill.baiyin_skill.filter({ num: e.num + 1, source: p, card: e.card }, target));
		},
		trigger: { source: "damageBegin1" },
		filter: (e, p) => !p.countCards("h") && sacrificialSkills(p).length > 0,
		async content(e, t, p) {
			const list = sacrificialSkills(p);
			const key = await p.chooseControl(list).set("prompt", "扼绝：失去一项技能").forResultControl();
			const general = [p.name1, p.name2].find(id => id && get.character(id, 3)?.includes(key));
			if (general) {
				p.storage.gz_hanjin_jin_lost ??= {};
				p.storage.gz_hanjin_jin_lost[general] ??= [];
				p.storage.gz_hanjin_jin_lost[general].add(key);
				p.syncStorage("gz_hanjin_jin_lost");
			}
			await p.removeSkills(key);
			if (!p.hasSkill(key)) t.num++;
		},
	},
	guoyi: {
		...targeted(levyTarget, "player"),
		position: "he", filterCard: c => get.type(c) === "basic",
		selectCard: [1, Infinity], selectTarget: () => ui.selected.cards.length,
		filterTarget: (c, p, x) => x !== p && x.countCards("he"), multitarget: true, multiline: true,
		check: levyCard,
		async content(e, t, p) {
			const choices = new Set();
			for (const x of e.targets.sortBySeat()) {
				if (!x.isIn()) continue;
				const options = [];
				if (x.countDiscardableCards(p, "e")) options.push("弃装备");
				if (x.countGainableCards(p, "h")) options.push("给手牌");
				if (!options.length) continue;
				const option = await x.chooseControl(options).set("prompt", "果毅").forResultControl();
				choices.add(option);
				if (option === "弃装备") await p.discardPlayerCard(x, "e", true);
				else await p.gainPlayerCard(x, "h", true);
			}
			if (choices.size === 2) {
				const [x] = await p.chooseTarget("果毅：对其中一名角色造成1点伤害", (_, p, x) => get.event().list.includes(x)).set("list", e.targets).set("ai", x => get.damageEffect(x, get.player(), get.player())).forResultTargets() || [];
				if (x) await x.damage(p);
			}
		},
	},
	ciwei: {
		scoreCard: counterCost,
		// useCard2 已完成应变增减目标。留在 useCard 统一写入 excluded，不取消原目标。
		trigger: { global: "useCard" }, direct: true,
		filter: (e, p) => e.player !== p && e.player === _status.currentPhase &&
			e.player.getHistory("useCard")[1] === e && p.countDiscardableCards(p, "he"),
		async content(e, t, p) {
			if (!await p.chooseToDiscard("慈威：弃置一张牌", "he").set("use", t).set("ai", c => lib.skill.gz_hanjin_jin_ciwei.scoreCard(c)).forResultBool()) return;
			p.logSkill(e.name);
			if (["basic", "trick"].includes(get.type(t.card))) {
				if (!t.targets?.length) return;
				const targets = await p.chooseTarget("慈威：令此牌对任意名目标无效", [1, t.targets.length], (_, p, x) => get.event().list.includes(x))
					.set("list", t.targets).set("scoreSource", t.player).set("scoreCard", t.card).set("ai", x => -get.effect(x, get.event().scoreCard, get.event().scoreSource, get.player())).forResultTargets();
				if (targets?.length) t.excluded.addArray(targets);
			} else if (!t.player.isLinked()) await t.player.link(true);
		},
	},
	hongxun: {
		trigger: { global: "phaseJieshuBegin" }, forced: true,
		filter: (e, p) => same(p, e.player) && (e.player.isDamaged() || e.player.isLinked()),
		async content(e, t) {
			if (t.player.isDamaged()) await t.player.draw();
			if (t.player.isLinked()) {
				await t.player.link(false);
				await t.player.draw();
			}
		},
	},
	chengliu: {
		mod: { aiOrder: chengliuOrder },
		linkScore: chengliuTarget,
		trigger: { player: "useCard1" },
		priority: 5,
		filter: e => ["basic", "trick"].includes(get.type(e.card)) && get.tag(e.card, "damage"),
		forced: true,
		async content(e, t, p) {
			// 应变只属于本次使用，不能把标签写回实体牌。
			t.card = new lib.element.VCard(t.card, t.cards);
			appendAdaptation(t, "fujia", "hanjin_thunder", "乘流·富甲改雷");
		},
		group: "gz_hanjin_jin_chengliu_link",
		subSkill: {
			link: {
				trigger: { player: "useCardAfter" }, direct: true,
				filter: (e, p) => get.tag(e.card, "damage") && damageBy(e).some(d => d.player.isIn() && !d.player.isLinked()),
				async content(e, t, p) {
					const list = damageBy(t).map(d => d.player);
					const targets = await p.chooseTarget("乘流：横置受到伤害的角色", [1, Infinity], (c, p, x) => get.event().list.includes(x) && !x.isLinked())
						.set("list", list).set("ai", x => lib.skill.gz_hanjin_jin_chengliu.linkScore(get.player(), x)).forResultTargets();
					if (!targets?.length) return;
					p.logSkill("gz_hanjin_jin_chengliu", targets);
					for (const x of targets) await x.link(true);
				},
			},
		},
	},
	keqing: {
		...active,
		ai: { order: active.ai.order, result: { player: linkedTarget } },
		filterTarget: (_, p, x) => p !== x && x.isLinked(),
		async content(e, t, p) {
			// 牌面技能只负责指定目标，结算已建立的关系由独立技能维护。
			const key = "gz_hanjin_jin_keqing_discard";
			p.storage[key] = e.target;
			p.syncStorage(key);
			p.addTempSkill(key, { player: "die" });
			p.markSkill(key);
		},
		subSkill: {
			discard: {
				...record,
				intro: { content: "player" },
				trigger: { global: ["useCard", "respond"] }, forced: true,
				filter: (e, p) => p.isIn() && p.storage.gz_hanjin_jin_keqing_discard === e.player && e.player.isLinked() && e.player.countDiscardableCards(e.player, "he"),
				async content(e, t) { await t.player.chooseToDiscard("he", true); },
			},
		},
	},
	lvli: {
		trigger: { source: "damageSource" }, usable: 1,
		check: bloodCost,
		filter: (e, p) => p.countCards("h") < p.hp || canDiscardHand(p),
		async content(e, t, p) {
			const n = p.countCards("h");
			if (n < p.hp && (!canDiscardHand(p) || await p.chooseBool("膂力：摸至体力值？取消则弃置全部手牌").set("choice", true).forResultBool())) {
				await p.draw(p.hp - n);
			} else {
				const cards = await p.chooseToDiscard("h", n, true).forResultCards();
				if (cards?.length === n && n > p.hp) await p.recover(n - p.hp);
			}
		},
	},
	duoqi: {
		...limited, trigger: { global: "phaseEnd" },
		filter: e => !e.player.countCards("h"),
		async content(e, t, p) {
			p.awakenSkill(e.name);
			p.insertPhase();
		},
	},
	qianqu: {
		trigger: { global: "phaseZhunbeiBegin" }, direct: true,
		filter: (e, p) => same(p, e.player),
		async content(e, t, p) {
			// 走原生用牌流程，保留转化技能与素材。应变条目只写到本次用牌上。
			let use;
			await p.chooseToUse({
				prompt: "前驱：使用无距离限制的杀",
				filterCard: (c, actor, event) => get.name(c, actor) === "sha" && lib.filter.cardEnabled(c, actor, event),
				filterTarget: (c, actor, target) => actor.canUse(c, target, false),
				addCount: false,
				logSkill: e.name,
				oncard(card) {
					use = this;
					this.card = new lib.element.VCard(card, this.cards);
					appendAdaptation(this, "zhuzhan", "hanjin_strip", "前驱·助战弃装备");
				},
			});
			if (!use || !damageBy(use).length || !t.player.isIn()) return;
			const cards = use.cards.filterInD("d");
			if (cards.length) await t.player.gain(cards, "gain2");
			if (t.player.isIn()) await t.player.draw();
		},
	},
	fuli: {
		trigger: { global: "phaseDrawBegin2" }, direct: true,
		filter: (e, p) => !e.numFixed && same(p, e.player),
		async content(e, t, p) {
			const x = t.player;
			if (!await x.chooseBool("复礼：多摸一张牌并展示一张手牌，本回合不能使用或打出该花色的牌").set("choice", true).forResultBool()) return;
			p.logSkill(e.name, x);
			t.num++;
			x.when("phaseDrawEnd").filter(u => u === t).step(async () => {
				if (!x.isIn() || !x.countCards("h")) return;
				const [c] = await x.chooseCard("复礼：展示一张手牌", "h", true).forResultCards();
				if (!x.getCards("h").includes(c)) return;
				const value = get.suit(c, x);
				await x.showCards([c]);
				if (!x.isIn()) return;
				restrictSuit(x, "gz_hanjin_jin_fuli_ban", value, { global: "phaseAfter" });
				if (p !== x && p.isIn() && x.getCards("h").includes(c)) await x.give(c, p);
			});
		},
	},
	fuli_ban: {
		...record,
		mod: {
			cardEnabled(c, p) { if (p.getStorage("gz_hanjin_jin_fuli_ban").includes(get.suit(c, p))) return false; },
			cardRespondable(c, p) { if (p.getStorage("gz_hanjin_jin_fuli_ban").includes(get.suit(c, p))) return false; },
		},
	},
	fengwu: {
		...targeted(extraUseTarget, "player"),
		selectTarget: [1, 3], filterTarget: true, multitarget: true, multiline: true,
		async content(e, t, p) {
			for (const x of e.targets.sortBySeat()) {
				if (!x.isIn()) continue;
				await x.chooseToUse({
					prompt: "风物：可以使用一张牌",
					filterCard: (c, actor, event) => lib.filter.cardEnabled(c, actor, event) && lib.filter.cardUsable(c, actor, event),
					filterTarget: lib.filter.filterTarget,
				});
			}
			if (suits.every(value => game.hasPlayer2(x => x.hasHistory("useCard", u => get.suit(u.card) === value)))) {
				await p.draw(2);
				if (p.isDamaged()) await p.recover();
			}
		},
	},
	fuxin: {
		trigger: { global: "phaseEnd" },
		filter: (e, p) => same(p, e.player) && (unused(e.player) || fired(e.player)),
		async content(e, t, p) {
			const x = t.player;
			if (unused(x)) {
				await p.draw();
				await give(p, x, 1);
			}
			if (fired(x)) {
				const [target] = await p.chooseTarget("腹心死士：视为使用杀", (_, p, y) => get.event().actor.inRange(y) && p.canUse({ name: "sha" }, y, false))
					.set("actor", x).set("ai", y => get.guozhanAttackScore(get.player(), y)).forResultTargets() || [];
				if (target) await p.useCard({ name: "sha", isCard: true }, target, false);
			}
		},
	},
	weizhan: {
		...active, filter: (e, p) => duelZones(p).length > 0,
		async content(e, t, p) {
			const zones = duelZones(p);
			if (!zones.length) return;
			const labels = { h: "手牌区", e: "装备区", j: "判定区" };
			const picked = await p.chooseButton(["唯瞻父兄：弃置所选区域所有牌", [zones.map(k => [k, labels[k]]), "textbutton"]], [1, zones.length], true).forResultLinks();
			if (!picked?.length) return;
			const cards = p.getCards(picked.join(""));
			const cost = p.discard(cards);
			await cost;
			const paid = cost.done?.cards2 || [];
			const count = picked.filter(pos => cost.done?.[pos + "s"]?.some(c => paid.includes(c))).length;
			if (!count) return;
			const duel = { name: "juedou", isCard: true };
			if (p.hasUseTarget(duel)) await p.chooseUseTarget(duel, true).set("selectTarget", [1, count]);
		},
	},
};

function unused(p) {
	return p.getSkills().some(k => lib.skill[k]?.limited && !p.awakenedSkills.includes(k));
}

function fired(p) {
	return p.hasHistory("useSkill", e => lib.skill[e.skill]?.limited);
}

export default Object.fromEntries(Object.entries(skills).map(([key, skill]) => [key.startsWith("_") ? key : prefix + key, skill]));
