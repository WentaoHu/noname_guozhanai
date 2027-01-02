import { fireRaid, expedition, extraTarget, groupPlan, keepDefense } from "./hanjinFormationAI.js";
import { recruitmentGain } from "../../commanders.js";
import { evaluateFollower, generalLoss } from "../../ai/commander.js";
import { isEnemy, attitudeOf, isAlly } from "../../ai/queries.js";
import { game, get, lib, ui, _status } from "noname";
import { publicRevival, rescueEstimate } from "./shiRescue.js";
import { guozhanPackEnabled } from "../../pool.js";

const limitedFollowers = new Set(["gz_shibing_mushun", "gz_shibing_zhoucang", "gz_shibing_qua", "gz_shibing_niujin"]);

const followerPool = () => Object.keys(lib.character).filter(name => {
	if (!name.startsWith("gz_shibing_") || limitedFollowers.has(name)) return false;
	const skills = get.character(name)?.skills;
	if (!skills?.length) return false;
	if (skills.some(key => key.startsWith("gz_bq_")) && !guozhanPackEnabled(get.guozhanPoolSettings(), "guozhan_bingqing_nu")) return false;
	return !game.hasPlayer(current => current.name1 === name || current.name2 === name);
});

const followerSkills = name => get.character(name)?.skills || [];

function ownsSkill(player, skill) {
	return [0, 1].some(slot => {
		const name = player["name" + (slot + 1)];
		return name && get.character(name)?.skills?.includes(skill);
	});
}

function syncLongfei() {
	const wanted = new Map();
	for (const owner of game.filterPlayer(current => current.hasSkill("gz_hj_longfei") && current.inline())) {
		const skills = (owner.getStorage("gz_hj_followers") || []).flatMap(followerSkills);
		for (const mate of game.filterPlayer(current => current !== owner && owner.inline(current))) {
			const set = wanted.get(mate) || new Set();
			skills.forEach(skill => set.add(skill));
			wanted.set(mate, set);
		}
	}
	for (const current of game.filterPlayer(current => current.storage.gz_hj_longfei_given || wanted.has(current))) {
		const given = current.storage.gz_hj_longfei_given || [];
		const next = [...(wanted.get(current) || [])];
		for (const skill of given) {
			if (!next.includes(skill) && !ownsSkill(current, skill)) current.removeSkill(skill);
		}
		for (const skill of next) {
			if (!current.hasSkill(skill)) current.addSkill(skill);
		}
		if (next.length) current.storage.gz_hj_longfei_given = next;
		else delete current.storage.gz_hj_longfei_given;
	}
}

function gainFollower(player, name) {
	player.markAuto("gz_hj_followers", [name]);
	for (const skill of followerSkills(name)) {
		if (!player.hasSkill(skill)) player.addSkill(skill);
	}
	syncLongfei();
}

// 穿心只比较本次亮出的翼从。原副将的暗将信息仅用于本人决定是否换将。
function grantedValue(viewer, recipient, name) {
	return evaluateFollower(viewer, recipient, get.guozhanView(recipient, viewer), { skills: followerSkills(name) }, {});
}

function replacement(viewer, target, name) {
	const [main, deputy] = get.guozhanView(target, viewer);
	const benefit = evaluateFollower(viewer, target, [main], { skills: followerSkills(name) }, { removed: deputy });
	return { benefit, cost: generalLoss(viewer, target, 1, deputy) };
}

function swapFollower(viewer, damage, name, change = replacement(viewer, damage.player, name)) {
	const target = damage.player;
	if (target === viewer && !target.canRemoveCharacter()) return false;
	const afterSwap = target.hp + (target.hujia || 0) - damage.num;
	const losesLifeSkill = (viewer === target || !target.isUnseen(1)) &&
		followerSkills(target.name2).some(key => ["gz_niepan", "gz_buqu", "gz_han_xinji"].includes(key) && !target.awakenedSkills.includes(key));
	if (losesLifeSkill && publicRevival(viewer, target)) return false;
	// 把能用的救援计入后再比较。仅换将能活时先保命，两边都救不回时保留原技能。
	if (afterSwap <= 1 && !publicRevival(viewer, target)) {
		const margin = afterSwap + Math.floor(rescueEstimate(viewer, target));
		if (margin <= 1) return margin === 1;
	}
	if (afterSwap <= 0) return false;
	const { benefit, cost } = change;
	return benefit > 0 && benefit + (afterSwap === 1 ? 1 : 0) > cost;
}

function chuanxinScore(player, damage, name) {
	const target = damage.player;
	const benefit = grantedValue(player, player, name);
	const shared = player.hasSkill("gz_hj_longfei") && player.inline() ? game.filterPlayer(mate => mate !== player && player.inline(mate))
		.reduce((total, mate) => total + grantedValue(player, mate, name) / 2, 0) : 0;
	// 拒绝时的额外伤害在能击穿护甲、迫使对手求桃时更值钱。
	const lethal = target.hp + (target.hujia || 0) === damage.num + 1;
	const refuse = (lethal ? 5 : 3) + benefit + shared;
	const change = replacement(player, target, name);
	const accept = change.cost - change.benefit;
	// 选牌时尚不知道对方是否接受。隐藏副将按普通副将估值。
	return swapFollower(player, damage, name, change) ? 0.8 * accept + 0.2 * refuse : 0.2 * accept + 0.8 * refuse;
}

async function placeGuanxing(player, cards, bottomCount) {
	const next = player.chooseToMove(bottomCount ? "恂恂：将两张牌置于牌堆底" : "恂恂：卜算两张", true);
	next.set("list", [["牌堆顶", cards], ["牌堆底"]]);
	if (bottomCount) next.set("filterOk", moved => moved[1].length === get.event().bottomCount);
	next.set("bottomCount", bottomCount);
	next.set("processAI", list => {
		const ordered = list[0][1].slice().sort((a, b) => get.value(b, get.player()) - get.value(a, get.player()));
		const topCount = ordered.length - get.event().bottomCount;
		return [ordered.slice(0, topCount), ordered.slice(topCount)];
	});
	const result = await next.forResult();
	const top = (result.moved?.[0] || []).slice();
	const bottom = (result.moved?.[1] || []).slice();
	top.reverse();
	await game.cardsGotoPile(top.concat(bottom), ["top_cards", top], (event, card) => (event.top_cards.includes(card) ? ui.cardPile.firstChild : null));
	game.addCardKnower(top, player);
	game.addCardKnower(bottom, player);
}

function qinbianTargets(player) {
	const card = { name: "zhujinqiyuan" };
	const legal = game.filterPlayer(current => current !== player && player.inRange(current) && lib.filter.targetEnabled2(card, player, current));
	if (!legal.length) return [];
	const farthest = Math.max(...legal.map(current => get.distance(player, current)));
	return legal.filter(current => get.distance(player, current) === farthest);
}

// 先估算所有已横置角色的弃牌得失，再决定是否值得把自己也横置。
function fenmingCardCost(target) {
	if (target.countCards("e")) return 1.5;
	const hand = target.countCards("h");
	return hand === 1 ? 1.5 : hand ? 1 : 0;
}

function fenmingDiscardScore(player) {
	return game.filterPlayer(target => target.isLinked() && target.countCards("he")).reduce((sum, target) => {
		const value = fenmingCardCost(target);
		if (target === player || isAlly(player, target)) return sum - value;
		return isEnemy(player, target) ? sum + value : sum;
	}, 0);
}

function fenmingLinkScore(player, target) {
	if (target.isLinked() || target === player || !isEnemy(player, target)) return 0;
	return fenmingCardCost(target);
}

function fenmingChoice(player, link) {
	const discard = fenmingDiscardScore(player);
	if (!link) return player.isLinked() && !player.storage.gz_hj_fenming_discard ? discard : 0;
	if (player.storage.gz_hj_fenming_link || player.storage.gz_hj_fenming_discard) return 0;
	const gains = game.filterPlayer().map(target => fenmingLinkScore(player, target)).sort((a, b) => b - a);
	const limit = Math.max(1, player.getDamagedHp());
	const added = gains.slice(0, limit).reduce((sum, value) => sum + value, 0);
	if (!added) return 0;
	const cost = player.isLinked() ? 0 : fenmingCardCost(player);
	return discard + added - cost;
}

async function yinghunEffect(player) {
	const num = player.getDamagedHp();
	const chosen = await player.chooseTarget("英魂：选择一名其他角色", (_card, source, target) => source !== target)
		.set("scoreNum", num)
		.set("ai", target => lib.skill.gz_hj_yinghun.scoreTarget(target)).forResult();
	if (!chosen.bool) return;
	const target = chosen.targets[0];
	let drawMany = num <= 1;
	if (!drawMany) {
		const drawThenDiscard = `摸${get.cnNumber(num)}张并弃置一张`;
		const discardMany = `摸一张并弃置${get.cnNumber(num)}张`;
		const control = await player.chooseControl(drawThenDiscard, discardMany).set("prompt", "英魂：选择一项").set("scoreTarget", target).set("scoreDrawThenDiscard", drawThenDiscard).set("scoreDiscardMany", discardMany).set("ai", () => lib.skill.gz_hj_yinghun.scoreControl()).forResult("control");
		drawMany = control === drawThenDiscard;
	}
	player.logSkillText("gz_hj_yinghun", target, drawMany ? `摸${num}弃1` : `摸1弃${num}`);
	if (drawMany) {
		if (num > 0) await target.draw(num);
		await target.chooseToDiscard("he", true);
	} else {
		await target.draw();
		if (num > 0) await target.chooseToDiscard("he", num, true);
	}
}

/** @type {Record<string, Skill>} */
export default {
	gz_hj_xunxun: {
		audio: "xunxun",
		trigger: { player: "drawBegin" },
		filter: (_event, player) => !player.hasHistory("gain", evt => evt.getParent()?.name == "draw"),
		async content(_event, _trigger, player) {
			const inside = _status.currentPhase === player;
			const cards = get.cards(inside ? 4 : 2);
			await game.cardsGotoOrdering(cards);
			await placeGuanxing(player, cards, inside ? Math.min(2, cards.length) : 0);
		},
	},
	gz_hj_qianxi: {
		scoreTarget(target) {
			if (isAlly(get.player(), target) || !target.countCards("h")) return 0;
			const attitude = get.guozhanAttitudeOf(get.player(), target);
			if (attitude >= 0) return 0;
			const pressure = get.player().hasSha() && get.player().canUse("sha", target) ? 2 : 1;
			return -attitude * pressure * Math.min(3, target.countCards("h"));
		},
		audio: "qianxi",
		trigger: { player: "phaseZhunbeiBegin" },
		async content(_event, _trigger, player) {
			await player.draw();
			const discarded = await player.chooseToDiscard("he", true, "潜袭：弃置一张牌")
				.set("ai", card => {
					const color = get.color(card, get.player());
					const canAttack = get.player().hasCard(other => other !== card && get.name(other, get.player()) === "sha", "hs");
					// 进攻时倾向封红色的闪，但不要为此弃掉唯一的杀。
					return 6 - get.value(card, get.player()) + (canAttack && color === "red" ? 2 : 0);
				}).forResult();
			const card = discarded.cards?.[0];
			if (!card) return;
			const result = await player.chooseTarget("潜袭：令距离1的角色不能使用或打出该颜色的手牌", (_card, source, target) => get.distance(source, target) === 1)
				.set("ai", target => lib.skill.gz_hj_qianxi.scoreTarget(target)).forResult();
			const target = result.targets?.[0];
			if (!target) return;
			target.storage.gz_hj_qianxi_color = get.color(card, player);
			target.addTempSkill("gz_hj_qianxi_block");
		},
		subSkill: {
			block: {
				charlotte: true,
				onremove: true,
				mark: true,
				intro: { content: storage => `不能使用或打出${get.translation(storage)}手牌` },
				mod: {
					cardEnabled(card, player) {
						if (get.position(card) === "h" && get.color(card, player) === player.storage.gz_hj_qianxi_color) return false;
					},
					cardRespondable(card, player) {
						if (get.position(card) === "h" && get.color(card, player) === player.storage.gz_hj_qianxi_color) return false;
					},
				},
			},
		},
	},
	gz_hj_guixiu: {
		audio: "guixiu",
		trigger: { player: ["showCharacterAfter", "phaseJieshuBegin"] },
		forced: true,
		filter(event, player) {
			if (event.name === "phaseJieshu") return !player.isDamaged();
			return event.toShow?.some(name => get.character(name)?.skills?.includes("gz_hj_guixiu"));
		},
		async content(_event, _trigger, player) {
			await player.draw(2);
		},
	},
	gz_hj_yongjue: {
		audio: "yongjue",
		filter: (_event, player) => player.canRemoveCharacter(),
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, _player, target) => target.isIn(),
		async content(event, _trigger, player) {
			const slot = player.name1 && get.character(player.name1)?.skills?.includes("gz_hj_yongjue") ? 0 : 1;
			await player.removeCharacter(slot);
			event.target.addSkill("gz_hj_perfect");
			event.target.addMark("gz_hj_perfect", 1);
			event.target.addSkill("gz_hj_cunsi");
		},
		ai: {
			order: 8,
			result: {
				target(player, target) {
					if (target !== player && !isAlly(player, target)) return 0;
					if (target.hasSkill("gz_hj_cunsi")) return 0;
					// 满体力优先保留结束阶段的摸牌，除非能救急或立即获得用杀收益。
					const urgent = target.hp <= 1;
					const attack = target === player && player.hasCard(card => get.name(card, player) === "sha" && player.getUseValue(card) > 0, "hs");
					if (!player.isDamaged() && !urgent && !attack) {
						const slot = get.guozhanView(player, player).findIndex(general => general?.active.includes("gz_hj_yongjue"));
						if (slot < 0 || recruitmentGain(player, slot) <= generalLoss(player, player, slot)) return 0;
					}
					return (urgent ? 3 : 1) + (attack ? 1 : 0);
				},
			},
		},
	},
	gz_hj_cunsi: {
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (event.card?.name === "sha" && _status.currentPhase === player) return player.getRoundHistory("useSkill", evt => evt.skill === "gz_hj_cunsi_sha").length === 0;
			if (event.card?.name === "tao" && _status.currentPhase !== player) return player.getRoundHistory("useSkill", evt => evt.skill === "gz_hj_cunsi_tao").length === 0;
			return false;
		},
		async content(_event, trigger, player) {
			player.logSkill(trigger.card.name === "sha" ? "gz_hj_cunsi_sha" : "gz_hj_cunsi_tao");
			// useCardAfter 早于处理区清理，只取仍在处理区或弃牌堆的实体牌。
			const cards = (trigger.cards || []).filterInD("od");
			if (cards.length) await player.gain(cards, "gain2");
		},
		subSkill: {
			sha: { charlotte: true },
			tao: { charlotte: true },
		},
	},
	gz_hj_perfect: {
		charlotte: true,
		marktext: "珠",
		intro: { name: "珠联璧合", content: "mark" },
	},
	gz_hj_yinghun: {
		logSkillText: false,
		scoreTarget(target) {
			const attitude = get.guozhanAttitudeOf(get.player(), target);
			if (isAlly(get.player(), target)) return 5 * get.event().scoreNum;
			if (attitude > 0) return attitude * get.event().scoreNum;
			// 敌人先摸一张，只有还能多弃牌时才有收益。
			return -attitude * Math.min(get.event().scoreNum - 1, target.countCards("he"));
		},
		scoreControl() {
			return (isAlly(get.player(), get.event().scoreTarget) || get.guozhanAttitudeOf(get.player(), get.event().scoreTarget) > 0 ? get.event().scoreDrawThenDiscard : get.event().scoreDiscardMany);
		},
		trigger: { player: "phaseZhunbeiBegin" },
		filter(_event, player) {
			if (player.storage.gz_hj_yinghun_skip) {
				delete player.storage.gz_hj_yinghun_skip;
				return false;
			}
			return player.getDamagedHp() > 0;
		},
		async content(_event, _trigger, player) {
			await yinghunEffect(player);
		},
	},
	gz_hj_hunshang: {
		audio: "hunzi",
		viceSkill: true,
		init(player) {
			if (player.checkViceSkill("gz_hj_hunshang") && !player.storage.gz_hj_hunshang_hp) {
				player.storage.gz_hj_hunshang_hp = true;
				player.removeMaxHp();
			}
		},
		trigger: { player: "phaseZhunbeiBegin" },
		filter: (_event, player) => player.hp === 1,
		forced: true,
		async content(_event, _trigger, player) {
			player.storage.gz_hj_yinghun_skip = true;
			player.addTempSkill("gz_hj_yinghun");
			player.addTempSkill("gz_yingzi");
			await yinghunEffect(player);
		},
	},
	gz_hj_fenming: {
		scoreTarget(target) {
			return fenmingLinkScore(get.player(), target);
		},
		audio: "fenming",
		enable: "phaseUse",
		filter: (_event, player) => !player.storage.gz_hj_fenming_link || !player.storage.gz_hj_fenming_discard,
		chooseButton: {
			dialog() {
				return ui.create.dialog("奋命", [["横置角色", "弃置横置角色的牌"], "textbutton"]);
			},
			filter(button, player) {
				if (button.link === "横置角色") return !player.storage.gz_hj_fenming_link;
				return !player.storage.gz_hj_fenming_discard && player.isLinked();
			},
			check: button => fenmingChoice(get.player(), button.link === "横置角色"),
			backup(links, player) {
				player.storage.gz_hj_fenming_choice = links[0];
				return { audio: "gz_hj_fenming", filterCard: () => false, selectCard: -1, async content(_event, _trigger, actor) { await lib.skill.gz_hj_fenming.settle(actor); } };
			},
			prompt: () => "奋命",
		},
		async settle(player) {
			if (player.storage.gz_hj_fenming_choice === "横置角色") {
				player.storage.gz_hj_fenming_link = true;
				const limit = Math.max(1, player.getDamagedHp());
				const result = await player.chooseTarget([1, limit], "奋命：横置至多" + limit + "名角色")
					.set("ai", target => lib.skill.gz_hj_fenming.scoreTarget(target)).forResult();
				for (const target of result.targets || []) if (!target.isLinked()) await target.link(true);
				if (!player.isLinked()) await player.link(true);
			} else {
				player.storage.gz_hj_fenming_discard = true;
				for (const target of game.filterPlayer(current => current.isLinked()).sortBySeat()) {
					if (target.countCards("he")) await player.discardPlayerCard(target, "he", true);
				}
			}
			player.addTempSkill("gz_hj_fenming_clear", "phaseUseAfter");
		},
		subSkill: { clear: { charlotte: true, onremove(player) { delete player.storage.gz_hj_fenming_link; delete player.storage.gz_hj_fenming_discard; } } },
		ai: {
			order: 7,
			result: { player: player => Math.max(0, fenmingChoice(player, true), fenmingChoice(player, false)) },
		},
	},
	gz_hj_duanxie: {
		audio: "duanxie",
		trigger: { player: "linkAfter" },
		forced: true,
		filter: (event, player) => event.player === player && !player.isLinked(),
		async content(_event, _trigger, player) {
			await player.draw(_status.currentPhase === player ? 2 : 1);
		},
	},
	gz_hj_chuanxin: {
		scoreButton(button) {
			return chuanxinScore(get.player(), get.event().scoreTrigger, button.link);
		},
		scoreActivation() {
			return swapFollower(get.player(), get.event().scoreTrigger, get.event().scoreName);
		},
		audio: "chuanxin",
		trigger: { source: "damageBegin1" },
		filter(event, player) {
			return ["sha", "juedou"].includes(event.card?.name) && (player.storage.gz_hj_followers || []).length < 2;
		},
		check(event, player) {
			const target = event.player;
			return isEnemy(player, target);
		},
		drawFollowers(pool) {
			return pool.randomSort().slice(0, 3);
		},
		async content(_event, trigger, player) {
			const shown = lib.skill.gz_hj_chuanxin.drawFollowers(followerPool());
			if (!shown.length) return;
			const result = await player.chooseButton(true, ["穿心：选择一种翼从", [shown, "character"]])
				.set("scoreTrigger", { player: trigger.player, num: trigger.num })
				.set("ai", button => lib.skill.gz_hj_chuanxin.scoreButton(button)).forResult();
			const name = result.links?.[0];
			if (!name) return;
			const deputy = trigger.player.name2;
			const canSwap = trigger.player.canRemoveCharacter();
			const accept = canSwap && await trigger.player.chooseBool(`穿心：是否将副将变更为${get.translation(name)}？否则伤害+1。`)
				.set("scoreTrigger", { player: trigger.player, num: trigger.num }).set("scoreName", name)
				.set("ai", () => lib.skill.gz_hj_chuanxin.scoreActivation()).forResult("bool");
			if (accept) {
				await trigger.player.reinit(deputy, name, false);
				return;
			}
			trigger.num++;
			gainFollower(player, name);
		},
	},
	gz_hj_longfei: {
		audio: "fengshi",
		zhenfa: "inline",
		global: "gz_hj_longfei_sync",
		onremove: syncLongfei,
	},
	gz_hj_longfei_sync: {
		charlotte: true,
		forced: true,
		popup: false,
		silent: true,
		trigger: { global: ["phaseBefore", "dieAfter", "showCharacterAfter", "removeCharacterAfter"] },
		filter: () => game.hasPlayer(current => current.hasSkill("gz_hj_longfei")),
		async content() {
			syncLongfei();
		},
	},
	gz_hj_lierong: {
		enable: "phaseUse",
		usable: 1,
		async content(_event, _trigger, player) {
			await player.loseHp();
			const bonus = player.getDamagedHp();
			player.storage.gz_hj_lierong_range = bonus;
			player.addTempSkill("gz_hj_lierong_range");
			await player.chooseUseTarget({ name: "sha", nature: "fire", isCard: true }, "烈戎：视为使用火【杀】");
		},
		subSkill: {
			range: {
				charlotte: true,
				onremove: true,
				mod: { attackRange: (player, range) => range + (player.storage.gz_hj_lierong_range || 0) },
			},
		},
		ai: { order: 6, result: { player: fireRaid } },
	},
	gz_hj_qinbian: {
		trigger: { player: "phaseJieshuBegin" },
		filter: (_event, player) => player.countCards("h") && qinbianTargets(player).length > 0,
		async content(_event, _trigger, player) {
			player.storage.gz_hj_qinbian_targets = qinbianTargets(player);
			await player
				.chooseToUse()
				.set("openskilldialog", "勤边：将一张手牌当【逐近弃远】使用")
				.set("norestore", true)
				.set("_backupevent", "gz_hj_qinbian_backup")
				.backup("gz_hj_qinbian_backup");
			delete player.storage.gz_hj_qinbian_targets;
		},
		subSkill: {
			backup: {
				filterCard: card => get.position(card) === "h",
				position: "h",
				viewAs: { name: "zhujinqiyuan" },
				filterTarget: (_card, player, target) => (player.storage.gz_hj_qinbian_targets || []).includes(target),
				check: keepDefense,
			},
		},
	},
	gz_hj_miluan: {
		scoreTarget(target) {
			return extraTarget(get.event().scoreCard, get.player(), target);
		},
		usable: 1,
		trigger: { player: "useCardToPlayered" },
		filter: event => event.isFirstTarget && event.targets?.length === 1 && event.target !== event.player,
		async content(_event, trigger, player) {
			const extra = Math.min(2, game.countPlayer(current => current !== trigger.target && !trigger.targets.includes(current)));
			if (!extra) return;
			const result = await player.chooseTarget([1, extra], `弭乱：额外指定至多${extra}名目标`, (_card, actor, target) => !get.event().excluded.includes(target) && lib.filter.targetEnabled2(get.event().scoreCard, actor, target))
				.set("excluded", [trigger.target, ...trigger.targets])
				.set("scoreCard", trigger.card)
				.set("ai", target => lib.skill.gz_hj_miluan.scoreTarget(target)).forResult();
			for (const target of result.targets || []) trigger.getParent().targets.add(target);
		},
	},
	gz_hj_huihua: {
		scoreControl() {
			return Math.max(0, get.event().scoreGroups.indexOf(groupPlan(get.player()).identity));
		},
		scoreAction() {
			return groupPlan(get.player()).choice ?? 0;
		},
		trigger: { player: "phaseJieshuBegin" },
		check: (_event, player) => groupPlan(player).score > 0,
		async content(_event, _trigger, player) {
			const groups = [...new Set(game.filterPlayer(current => current.identity && !["unknown", "ye"].includes(current.identity)).map(current => current.identity))];
			if (!groups.length) return;
			const control = await player.chooseControl(groups).set("prompt", "惠化：选择一个势力").set("scoreGroups", groups).set("ai", () => lib.skill.gz_hj_huihua.scoreControl()).forResult("control");
			const members = game.filterPlayer(current => current.identity === control);
			const covered = members.every(current => player.hasHistory("useCard", event => event.targets?.includes(current)));
			if (!covered) return;
			const choice = await player.chooseControl("摸牌", "弃牌").set("prompt", "惠化：令该势力各摸一张或各弃一张手牌").set("ai", () => lib.skill.gz_hj_huihua.scoreAction()).forResult("control");
			for (const current of members.sortBySeat()) {
				if (choice === "摸牌") await current.draw();
				else if (current.countCards("h")) await current.chooseToDiscard("h", true);
			}
		},
	},
	gz_hj_zongrong: {
		audio: "clanfuxun",
		mod: {
			targetInRange(card, player, target) {
				if (target.isLinked()) return true;
			},
			cardUsableTarget(card, player, target) {
				if (target.isLinked()) return true;
			},
		},
	},
	gz_hj_chuanzheng: {
		audio: "clanchenya",
		filter: (_event, player) => player.canRemoveCharacter(),
		limited: true,
		enable: "phaseUse",
		async content(_event, _trigger, player) {
			player.awakenSkill("gz_hj_chuanzheng");
			await player.removeCharacter(1);
			player.addSkill("gz_hj_xianjie");
			player.addTempSkill("gz_hj_chuanzheng_reward");
		},
		subSkill: {
			reward: {
				charlotte: true,
				trigger: { source: "dieAfter" },
				forced: true,
				async content(_event, _trigger, player) {
					await player.draw(3);
				},
			},
		},
		ai: { order: 8, result: { player: expedition } },
	},
	gz_hj_xianjie: {
		enable: "chooseToUse",
		filterCard: card => !get.tag(card, "damage"),
		viewAs: { name: "tiesuo" },
		position: "hes",
		prompt: "将一张非伤害牌当【铁索连环】使用",
		ai: { order: 6 },
	},
	gz_hj_wuxin: {
		trigger: { player: ["addToExpansionAfter", "loseAfter"] },
		filter(event, player) {
			if (event.name === "addToExpansion") return event.gaintag?.includes("huangjintianbingfu");
			const removed = Object.values(event.gaintag_map || {}).some(tags => tags?.includes("huangjintianbingfu"));
			return removed && player.getExpansions("huangjintianbingfu").length === 0;
		},
		async content(_event, _trigger, player) {
			const num = game.countPlayer(current => current.isMajor());
			if (num > 0) await player.chooseToGuanxing(num).set("prompt", "悟心：卜算");
		},
	},
	gz_qingzhou: {
		enable: "phaseUse",
		usable: 1,
		filterTarget(_card, _player, target) {
			const min = Math.min(...game.filterPlayer().map(current => current.countCards("h")));
			return target.countCards("h") === min;
		},
		async content(event, _trigger, player) {
			const target = event.target;
			const control = target.countCards("h") ? await target.chooseControl("弃置手牌", "受到伤害").set("prompt", "青州精锐").forResult("control") : "受到伤害";
			if (control === "弃置手牌") await target.chooseToDiscard("h", true);
			else await target.damage(player);
		},
		ai: { order: 6, result: { target: -1 } },
	},
	gz_lujiang: {
		enable: "phaseUse",
		filter(event, player) {
			const owners = game.countPlayer(current => current.hasSkill("gz_lujiang"));
			return (player.getStat("skill")?.gz_lujiang || 0) < owners;
		},
		async content(_event, _trigger, player) {
			const equips = player.countCards("e");
			const hands = player.countCards("h");
			if (hands > equips) {
				await player.chooseToDiscard("h", hands - equips, true);
				player.addTempSkill("gz_lujiang_sha", "phaseUseAfter");
				player.addMark("gz_lujiang_sha", 1, false);
			} else if (hands < equips) await player.draw(equips - hands);
		},
		subSkill: {
			sha: {
				charlotte: true,
				onremove: true,
				mod: { cardUsable: (card, player, num) => card.name === "sha" ? num + player.countMark("gz_lujiang_sha") : undefined },
			},
		},
		ai: { order: 5, result: { player: 1 } },
	},
};
