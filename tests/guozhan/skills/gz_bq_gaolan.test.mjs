export const scenarios = [{
	name: "矢·袭阵：对手拒绝被弃牌，阶段结束后仍保留手牌",
	seed: 123,
	players: [
		{ main: "gz_bq_gaolan", vice: "gz_jiaxu", hand: ["sha:club"] },
		{ main: "gz_sunquan", vice: "gz_ganning", hand: ["shan:heart"] },
	],
	deck: ["sha:heart"],
	action: { type: "phaseUse", player: 1 },
	decisions: [
		{ player: 1, skill: "gz_bq_xizhen", type: "chooseToDiscard", result: [0] },
		{ player: 2, skill: "gz_bq_xizhen", type: "chooseBool", result: false },
		{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
	],
	expectPlayer: 2,
	expect: { hand: ["shan:heart"], discard: ["sha:club"], hasSkills: { gz_bq_xizhen_ban: true } },
}];
