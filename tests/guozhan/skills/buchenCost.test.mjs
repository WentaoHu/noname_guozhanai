const decision = (skill, type, result, player = 1) => ({ skill, type, result, player });
const deck = ["sha:heart", "tao:diamond", "jiu:club"];
const discard = decision("phaseDiscard", "chooseToDiscard", [0]);
const cases = [
	["纵玄", "gz_bc_yufan", "gz_bc_zongxuan", { deck: ["sha:diamond", ...deck], discard: [] }],
	["流转", "gz_liuba", "gz_bc_liuzhuan", { discard: [] }],
	["续传", "gz_bc_maridi", "gz_bc_xuchuan", { discard: ["sha:diamond"] }],
];

export const scenarios = cases.flatMap(([label, main, skill, effect]) => [true, false].map(accept => ({
	name: "不臣按钮 " + label + (accept ? "确认" : "取消"),
	seed: 724,
	players: [
		{ main, vice: "gz_zhangliao", identity: "wei", hp: 2, maxHp: 4, hand: ["sha:diamond", "shan:club", "shan:heart"] },
		{ main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", hp: 4, maxHp: 4 },
	],
	deck,
	action: { type: "phaseDiscard", player: 1 },
	decisions: [discard, decision(skill, "chooseButton", accept ? [0] : false),
		...(accept && label === "续传" ? [decision(skill, "chooseTarget", [2]), decision(skill, "chooseToUse", false, 2)] : [])],
	expectPlayer: 1,
	expect: { skills: { [skill]: Number(accept) }, ...(accept ? effect : { deck, discard: ["sha:diamond"] }) },
})));

for (const accept of [true, false]) {
	const skill = "gz_bc_zhongyi";
	scenarios.push({
		name: "不臣按钮 踵乂" + (accept ? "确认" : "取消"),
		seed: 724,
		players: [
			{ main: "gz_bc_liuzan", vice: "gz_zhangliao", identity: "wei", hp: 4, maxHp: 4, hand: ["shan:club", "tao:heart"] },
			{ main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", hp: 4, maxHp: 4, hand: ["sha:diamond"] },
		],
		deck,
		action: { type: "sequence", player: 2, plays: [{ type: "useCard", card: "sha", target: 1 }, { type: "phaseJieshu" }] },
		decisions: [
			decision("sha", "chooseToUse", { card: "shan" }),
			decision(skill, "chooseButton", accept ? [0] : false),
			...(accept ? [decision(skill, "chooseCard", { card: "tao" }), decision(skill, "chooseTarget", [2]), decision(skill, "chooseToUse", false, 2)] : []),
		],
		expectPlayer: 1,
		expect: { skills: { [skill]: Number(accept) }, hp: 4, hand: accept ? [] : ["tao:heart"] },
	});
}
