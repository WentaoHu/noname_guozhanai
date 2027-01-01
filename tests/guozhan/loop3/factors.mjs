import { formulas, defaults, scores } from "../loop/policy.mjs";

export const registry = Object.fromEntries(Object.entries(formulas).map(([key,formula]) => [key,{ formula, scope:"common" }]));
Object.assign(registry,{
	clearShot:{ formula:"杀的目标无明闪且血量不超过二",scope:"common" },
	lastGuard:{ formula:"决斗目标恰有一张明杀且无其他手牌",scope:"common" },
	supplyGap:{ formula:"补牌对象中空手人数",scope:"common" },
	overflowDraw:{ formula:"补牌对象当前手牌已超过体力的人数",scope:"common" },
	stripped:{ formula:"无防具且空手的杀目标",scope:"common" },
	extraDodge:{ formula:"杀目标有一张空巢摸牌的明闪",scope:"hanjin" },
});
export const zero = Object.fromEntries(Object.keys(registry).map(k => [k,0]));

export function vectors({ choices, view, card, deck, taggedDodge }) {
	return choices.map(({ f,view:p },i) => {
		const sha = ["sha","fire"].includes(card);
		const recipients = i ? view?.recipients ?? [] : [];
		return { ...f,
			clearShot:Number(sha && p.hp <= 2 && !p.known.includes("shan")),
			lastGuard:Number(card === "juedou" && p.count === 1 && p.known.includes("sha")),
			supplyGap:recipients.filter(r => !r.cards.length).length,
			overflowDraw:recipients.filter(r => r.cards.length > r.hp).length,
			stripped:Number(sha && !p.count && !p.equip.some(c => ["bagua","tengjia","renwang"].includes(c))),
			extraDodge:Number(sha && deck === "hanjin" && taggedDodge[i]),
		};
	});
}
export function values(row,w) {
	const fs = vectors(row);
	const unit = Math.max(1,...row.choices.map(c => Math.abs(c.base))) / 4;
	return scores(row.choices,defaults).map((base,i) =>
		base + unit * Object.keys(zero).reduce((sum,k) => sum + fs[i][k]*w[k],0));
}

export async function experiment(row, choose, { weights, probe }) {
	const [a,b] = vectors(row);
	const probes = {};
	if (probe) for (const key of Object.keys(zero)) {
		if (a[key] === b[key]) continue;
		probes[key] = [];
		for (const value of [-4,4]) probes[key].push(await choose(values(row,{ ...zero,[key]:value })));
	}
	return { ...row, probes, selected:await choose(values(row,weights)) };
}
