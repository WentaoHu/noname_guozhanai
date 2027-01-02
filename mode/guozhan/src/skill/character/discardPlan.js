import { get } from "noname";
import { keepCost } from "./quanAI.js";

// 方案按选择事件隔离。只在实际评分的一端创建，避免跨网传递工厂闭包或候选手牌。
const plans = new WeakMap();
export function plannedDiscard(card, build) {
	const event = get.event();
	if (!plans.has(event)) plans.set(event, build());
	return plans.get(event)(card);
}

// chooseToDiscard 逐张询价，也会再次询问最佳牌。只在本次询问第一次评分时
// 取引擎已过滤的实体候选，避免选中一张后重新规划出互相矛盾的组合。
export function discardPlan(player, choose) {
	let payment;
	return card => {
		if (!payment) {
			const options = get.selectableCards().map(card => ({ card, cost: keepCost(card, player) }));
			options.sort((a, b) => a.cost - b.cost);
			payment = new Set(choose(options).map(option => option.card));
		}
		return payment.has(card) ? 1 : -1;
	};
}

// 一血时只考虑不会扣血的平置。按张数和字数保留最低代价，倒序更新防止重复用牌。
export function safeFlip(options) {
	const best = Array.from({ length: 5 }, () => []);
	best[0][0] = { cost: 0, cards: [] };
	for (const option of options) {
		if (option.cost >= 6) continue;
		const size = get.translation(option.card.name).length;
		for (let n = 4; n > 0; n--) {
			for (let len = size; len <= 7; len++) {
				const prev = best[n - 1][len - size];
				if (!prev) continue;
				const cost = prev.cost + option.cost;
				if (!best[n][len] || cost < best[n][len].cost) {
					best[n][len] = { cost, cards: [...prev.cards, option] };
				}
			}
		}
	}
	return best[4].filter(Boolean).sort((a, b) => a.cost - b.cost)[0]?.cards ?? [];
}
