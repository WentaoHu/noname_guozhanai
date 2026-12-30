import { baseRatings } from "./baseRatings.generated.js";

export { baseRatings };

const dimensionNames = ["资源获取", "输出", "控制", "生存", "团队贡献", "发动机会", "国战额外收益"];

export function guozhanRating(id) {
	const data = baseRatings[id];
	if (!data || !Number.isInteger(data.baseScore) || data.baseScore < 1 || data.baseScore > 100) return null;
	if (!Array.isArray(data.dimensions) || data.dimensions.length !== dimensionNames.length) return null;
	if (!data.dimensions.every(value => Number.isFinite(value) && value >= 0 && value <= 10)) return null;
	return {
		baseScore: data.baseScore,
		dimensions: dimensionNames.map((label, i) => ({ label, value: data.dimensions[i] })),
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
