import { baseRatings } from "./baseRatings.generated.js";

export { baseRatings };

export function guozhanBaseScore(id) {
	return typeof id === "string" && Object.hasOwn(baseRatings, id) ? baseRatings[id].baseScore : null;
}

export function compatibleRank(id, score) {
	if (!Number.isInteger(score) || score < 1 || score > 100) {
		throw new RangeError(`Invalid guozhan base score for ${id}: ${score}`);
	}
	return 1 + [30, 40, 50, 60, 70, 80, 90].filter(boundary => score >= boundary).length;
}
