const owner = { main: "gz_bq_chenqun", vice: "gz_zhangliao", hand: ["sha:spade", "tao:heart", "guohe:club"] };
const target = { main: "gz_sunquan", vice: "gz_ganning", hp: 2, maxHp: 4 };
const other = { main: "gz_zhouyu", vice: "gz_lvmeng" };
const skill = "gz_bq_pindi";
export const scenarios = [{
	name: "矢·品第法恩：先令受伤者摸一张并横置自己，再用锦囊让第三人摸两张",
	seed: 321,
	players: [owner, target, other],
	deck: ["sha:heart", "jiu:club", "tao:heart", "sha:spade", "shan:heart"],
	action: { type: "phaseUse", player: 1 },
	decisions: [
		{ player: 1, type: "chooseToUse", skill: "phaseUse", result: { skill, cards: [0], target: 2 } },
		{ player: 1, type: "chooseBool", skill: "gz_bq_faen", result: true },
		{ player: 1, type: "chooseToUse", skill: "phaseUse", result: { skill, cards: ["guohe"], target: 3 } },
		{ player: 1, type: "chooseToUse", skill: "phaseUse", skillOptions: { [skill]: false }, result: false },
	],
	expectPlayer: 3,
	expect: { hand: ["tao:heart", "sha:spade"], discard: ["sha:spade", "guohe:club"], skills: { gz_bq_pindi: 2, gz_bq_faen: 1 } },
}];
