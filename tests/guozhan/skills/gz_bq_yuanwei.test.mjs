const owner = { main: "gz_bq_yuanwei", vice: "gz_han_hejin", hand: ["sha:club", "shan:spade", "tao:diamond", "shan:heart"] };
const recipient = { main: "gz_sunquan", vice: "gz_ganning" };
const other = { main: "gz_caocao", vice: "gz_zhangliao" };
const skill = "gz_bq_suoling";
export const scenarios = [[], ["shan:diamond", "tao:heart"]].map(hand => ({
	name: "矢·唆令：不足两黑时只能反杀，交牌后" + (hand.length ? "等量不触发" : "多于收牌者可趋奉"),
	seed: 31,
	players: [owner, { ...recipient, hand }, other],
	deck: ["sha:heart", "jiu:heart", "tao:heart"],
	action: { type: "phaseUse", player: 1 },
	decisions: [
		{ player: 1, type: "chooseToUse", skill: "phaseUse", result: { skill, cards: [0], targets: [2, 3] } },
		...(hand.length ? [] : [{ player: 1, skill: "gz_bq_qufeng", type: "chooseTarget", result: [2] }]),
		{ player: 3, skill, type: "chooseToUse", result: false },
		{ player: 1, type: "chooseToUse", skill: "phaseUse", skillOptions: { [skill]: false }, result: false },
	],
	expectPlayer: 2,
	expect: { hand: hand.length ? [...hand, "sha:club"] : ["sha:club", "jiu:heart"], skills: { gz_bq_qufeng: Number(!hand.length) } },
}));
