import { intent } from "./intent.js";
import { stance } from "./balance.js";
import { responseView } from "../knowledge/index.js";
import { game, get, _status, lib } from "noname";
import { publicRevival, visibleSkill } from "../../skill/character/shiRescue.js";
import { forces, forecast } from "./field.js";
import { assessCamp, objective, scoreDelay, scoreTarget } from "./focus.js";

// Rebuild for each query. Neither canUse nor any effect/attitude callback
// belongs on this path (also used from rawAttitude).
export function board(viewer, target) {
	const players = game.players;
	const start = players.indexOf(_status.currentPhase ?? viewer);
	const rows = new Map();
	for (const [i, p] of players.entries()) {
		const group = get.guozhanPublicGroup(viewer, p);
		const offset = (i - start + players.length) % players.length;
		const ready = !p.isTurnedOver() && !p.skipList?.includes("phaseUse") && !p.hasJudge("lebu");
		const ally = group === "ye" && players.find(other => other !== p && !other.isUnseen() && p.isFriendOf(other));
		const side = ally ? (ally.identity === "ye" ? players.find(other => other === p || other === ally) : ally.identity) : p;
		const row = {
			side: group === "unknown" ? null : group === "ye" ? side : group,
			life: Math.max(0, p.hp) + (p.hujia || 0), cards: p.countCards("he"),
			tempo: ready ? 1.5 - offset / players.length : 0,
			rank: p === target ? get.guozhanVisibleRank(p) * 0.45 : 0,
		};
		rows.set(p, row);
	}
	const camps = assessCamp(rows.values());
	const goal = rows.has(target) && objective(camps, rows.get(viewer)?.side, rows.get(target));
	return { camps, rows, goal };
}

// Project only ordinary public deaths. See PlayerGuozhan.dieAfter2 and
// GameGuozhan.tryResult. Never simulate a hidden reveal or a lord transition.
function outcome(viewer, source, target) {
	const rest = game.players.filter(p => p !== target);
	const win = rest.length > 0 && rest.every(p => p.identity !== "unknown" && p.isFriendOf(source)
		&& (rest.length === 1 || (!p.isUnseen(0) && lib.character[p.name1]?.group !== "ye")));
	if ((source !== viewer && (!source.isFriendOf(viewer) || source.isUnseen(2)))
		|| [source, target].some(p => ["unknown", "ye"].includes(p.identity) || p.isUnseen(0) || get.is.jun(p.name1))
		|| source.shijun || source.shijun2 || target.hasSkillTag("noDieAfter", null, source)
		|| source.hasSkillTag("noDieAfter2", null, target)) return { win: false, reward: 0 };
	// get.population includes the still living victim, cancelling the +1.
	const reward = source.identity === target.identity ? -source.countCards("he") : get.population(target.identity)
		+ Number(visibleSkill(source, source, "gz_bq_chouhai")) + Number(visibleSkill(source, target, "gz_bq_chouhai"));
	return { win, reward };
}

// Only certify plain attacks in reviewed public positions. Other printed
// abilities (including redirects, conversions and rescue skills) leave a range.
const ordinary = new Set([
	"gz_tuxi", "gz_luoyi", "gz_qiangxi", "gz_xingshang", "gz_fangzhu", "gz_rende", "gz_wusheng",
	"gz_paoxiao", "gz_liegong", "gz_kuanggu", "gz_qiaobian", "gz_yiji", "gz_qingzi", "gz_weikui",
	"gz_lizhan", "gz_jianxiong", "gz_zhiheng", "gz_keji", "gz_mouduan", "qixi", "yinghun",
	"gz_luanji", "gz_qun_shuangxiong", "gz_xiaoguo", "gz_duanliang", "gz_changqu",
]);

function unresolved(viewer, player) {
	return player.isUnseen(2) || get.guozhanView(player, viewer).some(slot => slot?.active.some(s => !ordinary.has(s)))
		|| player.getCards("e").some(card => get.subtype(card) === "equip2")
		|| player.countCards("s") > 0 || player.countCards("h") > player.getKnownCards(viewer).length;
}

export function evaluate(viewer, target, { engine, card, source = viewer, cost, direct = false }) {
	const { rows, camps, goal } = board(viewer, target);
	if (!goal || !Number.isFinite(goal.threat) || viewer === target || get.guozhanLikelyAlly(viewer, target)) return null;
	if (engine != null && !(engine > 0)) return null;
	const row = rows.get(target);
	if (camps.size >= 3 && row.side && rows.has(viewer) && get.guozhanStrategyEnabled?.(viewer, "AI-14") !== false) {
		const units = forces(viewer, rows);
		goal.field = forecast(units, units[game.players.indexOf(viewer)], units[game.players.indexOf(target)]);
	}
	if (card?.name === "lebu" && engine > 0) {
		if (target.isUnseen() || !goal.rival) return null;
		const result = scoreDelay(goal, engine, target.countCards("h"), row.tempo);
		return Number.isFinite(result.score) ? result : null;
	}
	// The engine already values fire damage. Consult the armor's actual filter
	// only to decide whether the damage crosses the elimination threshold.
	const slash = card?.name === "sha";
	const fireBonus = slash && source === viewer && target.getEquip("tengjia") &&
		!source.hasSkillTag("unequip_ai", false, { name: card.name, card, target }) &&
		lib.skill.tengjia2.filter({ card, source, hasNature: nature => game.hasNature(card, nature) }, target);
	const damage = direct || slash ? (fireBonus ? 2 : 1) : 0;
	const lethal = row.life > 0 && row.life <= damage;
	const has = skill => visibleSkill(viewer, target, skill);
	const counter = has("gz_yiji") ? 2 : has("gz_fangzhu") || has("gz_ganglie") ? 1.5 : 0;
	let defense = false, uncertain = false, support = 0;
	const view = lethal && responseView(viewer);
	let unopposed = 1;
	if (lethal) {
		const dodge = !direct && view.estimate(target, "shan", { ignoreArmor: !!fireBonus });
		if (dodge) unopposed *= 1 - (dodge.pPlay ?? 0);
		defense = publicRevival(viewer, target) || (!direct && ((!fireBonus && target.getEquip(2)) ||
			dodge.pLegal === 1));
		uncertain = !direct && (!!card.nature || target.isLinked());
	}
	for (const [p, ally] of rows) {
		if (p !== source && lethal) {
			if (unresolved(viewer, p)) uncertain = true;
			const rescue = view.estimate(p, "tao", { dying: target });
			if (rescue.pLegal === 1) defense = true;
			if (p === target || ally.side != null && ally.side === row.side) unopposed *= 1 - (rescue.pPlay ?? 0);
		}
		if (p === viewer || p === source || p === target || !ally.tempo || !p.isIn() ||
			p.isUnseen() || !viewer.isFriendOf(p)) continue;
		if (p.getKnownCards(viewer).some(c => get.name(c, p) === "sha" && p.canUse(c, target))) support++;
	}
	const { win, reward } = lethal ? outcome(viewer, source, target) : { win: false, reward: 0 };
	const urgent = !direct && source === viewer && source.hp === 1 && source.countCards("h") <= 1 &&
		_status.currentPhase === source && (source.hasSkill("gz_paoxiao") || source.getEquip("zhuge"));
	const action = { engine, slash, damage, lethal, unopposed, defense: !!defense, uncertain, reward, win, urgent: !!urgent, cost,
		counter, support, fatalCounter: source.hp <= 1 && has("gz_ganglie") };
	// Prefer a reachable two-hit finish to spreading one damage. No
	// certainty bonus: conversion and rescue are checked again after hit one.
	if (slash && source === viewer && _status.currentPhase === viewer && row.life === 2
		&& !goal.preserve && !counter && !target.countCards("h") && !target.getEquip(2)
		&& viewer.hp > 1 && viewer.hasSkill("gz_paoxiao") && viewer.hasSkill("gz_wusheng")
		&& get.guozhanStrategyEnabled?.(viewer, "AI-14B") !== false
		&& viewer.countCards("h", c => c.name === "sha" || c.name === "shan" && get.color(c, viewer) === "red") >= 2) {
		action.doubleStrike = true;
	}
	if (source === viewer && !direct) action.stance = stance(viewer, target, goal.field, action);
	if (goal.field && source === viewer && slash && get.guozhanStrategyEnabled?.(viewer, "AI-16A") !== false) {
		const id = game.players.indexOf(target);
		const plan = intent(goal.field, game.players.indexOf(viewer), action, id);
		if (plan?.mode === "wait" && viewer.isUnseen() && get.guozhanStrategyEnabled?.(viewer, "AI-16B") !== false) plan.mode = "store";
		action.intent = plan;
		// Share AI-15's pressure slot. A known, reachable attack can
		// outrank an empty seat even without a repeating crossbow.
		if (plan?.threat === id && plan.reason === "reachable-attack" && !lethal && !counter &&
			!goal.preserve && !action.doubleStrike && !action.stance && _status.currentPhase === viewer) {
			action.exposure = Math.max(action.exposure || 0, 1.5);
		}
	}
	const result = scoreTarget(goal, action);
	return Number.isFinite(result.score) ? { ...result, goal, action } : null;
}

// Only an ordinary physical counter, on the first response. Never extend
// the preference to an unknown ally, a counter-counter or a seal payment.
export function counterIntent(viewer, source, target, card, state) {
	if (state !== 1 || card.name !== "wanjian" || viewer.hp < 2 || target.hp !== 1 || target.hujia ||
		!viewer.countCards("h", c => c.name === "wuxie" && get.name(c, viewer) === "wuxie" && lib.filter.cardEnabled(c, viewer, "forceEnable")) || [viewer,source,target].some(p => !p || p.isUnseen()) ||
		get.guozhanStrategyEnabled?.(viewer,"AI-16B") === false ||
		get.guozhanStrategyEnabled?.(viewer,"AI-16A") === false) return;
	const { rows } = board(viewer);
	const units = forces(viewer, rows);
	const at = p => units[game.players.indexOf(p)];
	const self = at(viewer), victim = at(target), attacker = at(source);
	if (!self || !victim || !attacker || new Set([self.group,victim.group,attacker.group]).size !== 3) return;
	const field = forecast(units, self, victim);
	const plan = intent(field, self.index);
	const leader = field.sides.find(c => c.side === attacker.group);
	if (!plan || plan.mode === "survive" || plan.primary !== attacker.group || plan.partner !== victim.index ||
		!leader || field.sides.some(s => s !== leader && s.size >= leader.size) ||
		target.getEquip(2) || target.countCards("h") !== target.getKnownCards(viewer).length ||
		responseView(viewer).estimate(target, "shan").pLegal !== 0) return;
	return { ...plan, threat: attacker.index, target: victim.index, mode: "cooperate", reason: "prevent-third-party-loss", score: 2 };
}
