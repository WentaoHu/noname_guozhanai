import { get, lib } from "noname";
import { responseView, visibleSkill } from "../knowledge/index.js";

// Same public substitutes as responseView for an empty seat. Keep
// equipment and visible Eight Trigrams on the full estimation path.
export function noMaterial(actor, target, name) {
	return !target.countCards("hes") && (name !== "shan" || !visibleSkill(actor, target, "bazhen"));
}

const owed = { wanjian: "shan", nanman: "sha" };

// Use the expansion function on a private list. The representative alone
// is passed back to chooseTarget. The engine still expands it on use.
function groups(actor, card, seats) {
	const seen = new Set(), result = [];
	for (const p of seats) {
		if (seen.has(p) || !actor.canUse(card,p)) continue;
		const targets = [p];
		lib.card.lulitongxin.changeTarget(actor, targets);
		for (const t of targets) seen.add(t);
		result.push({ representative: p, targets });
	}
	return result;
}

export function groupPlan(actor, items, seats, timeout, publicRevival) {
	let view;
	const order = seats.slice().sortBySeat(actor);
	const allies = new Set(seats.filter(p => get.guozhanLikelyAlly(actor,p)));
	const sign = p => allies.has(p) ? -1 : p.isUnseen() ? 0 : 1;
	const eligible = new Set(items);
	const element = items.some(c => c.name === "lulitongxin") && actor.getCardUsable("sha") > 0 &&
		actor.getCards("h").some(c => c.name === "sha" && ["fire","thunder"].includes(c.nature) &&
			seats.some(t => sign(t) > 0 && actor.canUse(c,t)));
	let best = { score: 0, first: { kind: "stop" }, reason: "hold" };
	let nodes = 0;
	const lines = [];
	for (const item of items) {
		const kind = item.name;
		const choices = kind === "lulitongxin" ? groups(actor,item,seats) :
			[{ targets: order.filter(t => t !== actor && actor.canUse(item,t)) }];
		if (!choices.length) return { fallback: "no-target", nodes };
		for (const { representative, targets } of choices) {
			const sequence = order.filter(t => targets.includes(t));
			let score = -0.45, unsafe = false;
			const effects = [];
			const spent = new Set(), fallen = new Set();
			for (const t of sequence) {
				if (timeout()) return { fallback: "timeout", nodes };
				nodes++;
				const side = sign(t);
				const life = t.hp + (t.hujia || 0);
				const id = seats.indexOf(t);
				if (representative) {
					const draw = t.isLinked();
					const value = draw ? -side : t.hasSkillTag("noLink") ? 0 : side * (element ? 0.65 : 0.25);
					score += value;
					effects.push([id, draw ? "draw" : "link", value]);
					continue;
				}
				// A known counter can protect its holder. Do not spend it
				// speculatively on earlier seats, or assume rescue of an ally.
				const armor = t.getEquip("tengjia") && !t.hasSkillTag("unequip2");
				if (side < 0 && life <= 1 && !armor && !t.countCards("hes")) {
					unsafe = true;
					effects.push([id,"ally-lethal",-life]);
					break;
				}
				const response = noMaterial(actor, t, owed[kind]) ? { pPlay: 0, evidence: {} }
					: (view ??= responseView(actor)).estimate(t, owed[kind], { type: "respond" });
				const counter = side > 0 && t.countCards("he") ? (view ??= responseView(actor)).estimate(t,"wuxie") : null;
				const hit = armor ? 0 : (1 - (response.pPlay ?? 0.5)) * (1 - (counter?.pPlay ?? 0));
				if (side < 0 && life <= 1 && !armor && (!response.evidence.ready || response.evidence.blocked)) unsafe = true;
				let rescued = 0;
				if (life <= 1 && side > 0) {
					if (publicRevival(actor, t)) rescued = 1;
					for (const p of order) {
						if (rescued === 1) break;
						if (spent.has(p) || fallen.has(p)) continue;
						if (p !== t && (p.isUnseen() || !t.isFriendOf(p))) continue;
						if (!p.countCards("hes")) continue;
						const save = (view ??= responseView(actor)).estimate(p, "tao", { dying: t });
						rescued += (1 - rescued) * (save.pPlay ?? 0);
						// Do not count a single exposed Peach twice.
						if (hit === 1 && save.pPlay === 1 && save.expected === 1) spent.add(p);
					}
					if (hit === 1 && rescued === 0) fallen.add(t);
				}
				const value = hit * (side > 0 ? 1 + (life <= 1 ? 2 * (1 - rescued) : 0) : side < 0 ? -1.5 : -0.25);
				score += value;
				effects.push([id,owed[kind],value]);
			}
			if (!Number.isFinite(score)) return { fallback: "invalid", nodes };
			lines.push({ kind, score, unsafe, effects });
			if (unsafe || score <= best.score) continue;
			best = { score, first: { kind }, item, targets: representative ? [representative] : undefined,
				reason: representative ? "group" : "area", order: effects.map(e => e[0]) };
		}
	}
	return { ...best, eligible, nodes, lines, order: best.order ?? lines[0]?.effects.map(e => e[0]) };
}
