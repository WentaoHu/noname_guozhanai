export const scenarios = [{
	name: "矢·秉正：回合结束时令手牌不足的角色摸牌，等于体力后自己也摸牌",
	seed: 378,
	players: [{ main: "gz_bq_dongyun", vice: "gz_weiyan" }, { main: "gz_caocao", vice: "gz_zhangliao", hp: 1 }],
	deck: ["sha:club", "tao:heart", "shan:heart"],
	action: { type: "turn", player: 2, phases: ["phaseZhunbei"] },
	decisions: [
		{ player: 1, skill: "gz_bq_bingzheng", type: "chooseTarget", result: [2] },
		{ player: 1, skill: "gz_bq_bingzheng", type: "chooseToGive", result: { card: "tao" } },
	],
	expectPlayer: 2,
	expect: { hand: ["sha:club", "tao:heart"], deck: ["shan:heart"] },
}];

const resolveInvasion = player => [
	{ player: 1, skill: "_wuxie", type: "chooseToUse", result: false },
	{ player, skill: "nanman", type: "chooseToRespond", result: false },
];

scenarios.push({
	name: "矢·舍宴：首张锦囊增加目标，两次仅能增加一次",
	seed: 404,
	players: [
		{ main: "gz_sunquan", vice: "gz_ganning", hand: ["nanman:club", "nanman:spade"] },
		{ main: "gz_bq_dongyun", vice: "gz_weiyan", hp: 3 },
		{ main: "gz_xiahouyuan", vice: "gz_zhangliao", hp: 4 },
	],
	deck: ["jiu:spade", "sha:heart"],
	action: { type: "useCards", player: 1, plays: [{ card: "nanman", target: 2 }, { card: "nanman", target: 2 }] },
	decisions: [
		{ player: 2, skill: "gz_bq_sheyan", type: "chooseTarget", result: [3] },
		...resolveInvasion(2), ...resolveInvasion(3), ...resolveInvasion(2),
	],
	expectPlayer: 3, expect: { hp: 3, skills: { gz_bq_sheyan: 1 } },
});
