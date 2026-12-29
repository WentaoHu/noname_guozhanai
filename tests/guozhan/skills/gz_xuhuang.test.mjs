const xuhuang = { main: "gz_xuhuang", vice: "gz_zhangliao", identity: "wei", shown: 1 };
const shu = { main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", shown: 1, judge: ["bingliang:spade"] };
const wu = { main: "gz_ganning", vice: "gz_lvmeng", identity: "wu", shown: 1 };

function duanliang(name, result, hand) {
	return {
		name: "徐晃 断粮 " + name,
		players: [xuhuang, shu, wu],
		deck: ["sha:heart", "shan:diamond", "tao:heart"],
		action: { type: "turn", player: 2, phases: ["phaseJudge", "phaseDraw"] },
		decisions: [
			{ player: 3, skill: "_wuxie", type: "chooseToUse", result: false },
			{ player: 1, skill: "gz_duanliang_draw", type: "chooseTarget", promptIncludes: "是否选择一名角色摸一张牌", forced: false, result },
		],
		expectPlayer: 3,
		expect: { hand, skills: { gz_duanliang_draw: result ? 1 : 0 } },
		expectSeats: { 1: { hand: [] }, 2: { hand: [] } },
	};
}

export const scenarios = [
	duanliang("跳过摸牌阶段后直接选人补牌", [3], ["shan:diamond"]),
	duanliang("取消选人视为未发动", false, []),
];
