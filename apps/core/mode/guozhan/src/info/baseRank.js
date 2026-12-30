import { baseRatings } from "./baseRatings.generated.js";

export { baseRatings };

// 第七项国战适应性保留在原始评分中，面板只展示前六项。
const visibleDimensions = ["资源获取", "输出", "控制", "生存", "团队贡献", "发动机会"];
const scoreExplanation = "基础分综合评估武将的常规表现，也考虑暗将、势力分布和座次等条件能带来的收益。各项权重不同，总分经过人工校准，不随本局座次变化。";

export function guozhanRating(id) {
	const data = baseRatings[id];
	if (!data || !Number.isInteger(data.baseScore) || data.baseScore < 1 || data.baseScore > 100) return null;
	if (!Array.isArray(data.dimensions) || data.dimensions.length !== 7) return null;
	if (!data.dimensions.every(value => Number.isFinite(value) && value >= 0 && value <= 10)) return null;
	return {
		baseScore: data.baseScore,
		explanation: scoreExplanation,
		dimensions: visibleDimensions.map((label, i) => ({ label, value: data.dimensions[i] })),
	};
}

export function guozhanBaseScore(id) {
	return typeof id === "string" && Object.hasOwn(baseRatings, id) ? baseRatings[id].baseScore : null;
}

export function compatibleRank(id, score) {
	if (!Number.isInteger(score) || score < 1 || score > 100) {
		throw new RangeError(`Invalid guozhan base score for ${id}: ${score}`);
	}
	return 1 + [30, 40, 50, 60, 70, 80, 90].filter(boundary => score >= boundary).length;
}
