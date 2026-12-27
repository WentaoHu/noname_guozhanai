const zhangjiao = { main: "gz_zhangjiao", vice: "gz_yuji", judge: ["lebu:club"] };
const opponent = { main: "gz_caocao", vice: "gz_zhangliao" };

export const scenarios = [true, false].map(black => ({
	name: "鬼道：乐不思蜀判出方片三尖两刃刀，" + (black ? "黑桃挟天子能改判" : "仅有方片挟天子时不询问"),
	seed: 1934,
	players: [zhangjiao, { ...opponent, hand: [black ? "xietianzi:spade:1::lianheng" : "xietianzi:diamond:4::lianheng"] }],
	deck: ["shan:heart", "sanjian:diamond:12", "shan:heart"],
	action: {
		type: "sequence", player: 1,
		plays: [{ type: "phaseUse", player: 2, turn: 2 }, { type: "phaseJudge" }],
	},
	decisions: [
		{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { skill: "_lianheng", cards: [0], target: 1 } },
		{ player: 2, skill: "phaseUse", type: "chooseToUse", result: false },
		...(black ? [{ player: 1, skill: "guidao", type: "chooseCard", result: { card: "xietianzi" } }] : []),
	],
	expect: {
		hand: [black ? "sanjian:diamond" : "xietianzi:diamond"],
		discard: ["lebu:club", black ? "xietianzi:spade" : "sanjian:diamond"],
		skills: { guidao: black ? 1 : 0 },
	},
}));
