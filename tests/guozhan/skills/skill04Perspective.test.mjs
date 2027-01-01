const phaseUse = { type: "phaseUse", player: 1 };
const jin = (main, hand = [], extra = {}) => seat("gz_hanjin_jin_" + main, "gz_hanjin_jin_simayan", "jin", hand, extra);
const shu = (hand = [], extra = {}) => seat("gz_guanyu", "gz_zhangfei", "shu", hand, extra);
const wei = (hand = [], extra = {}) => seat("gz_caocao", "gz_xiahoudun", "wei", hand, extra);

function seat(main, vice, identity, hand, extra) {
	return { main, vice, identity, shown: 1, hand, hp: 4, maxHp: 4, ...extra };
}

function scene(label, players, expect, expectSeats) {
	return {
		name: "SKILL-04 评分视角 " + label, seed: 1904, hanjin: true, commanders: false, bots: "all",
		players, deck: ["shan:club", "sha:spade", "shan:diamond", "jiu:club", "tao:heart", "sha:club"],
		action: phaseUse, decisions: [], expectPlayer: 1, expect, expectSeats,
	};
}

const skill = (name, count = 1) => ({ skills: { ["gz_hanjin_jin_" + name]: count } });
const malong = equip => seat("gz_hj_malong", "gz_hanjin_jin_simayan", "jin", [], { equip });

export const scenarios = [
	scene("夏侯徽识度以大点争夺敌方多手牌", [
		jin("xiahouhui", ["shan:diamond:13"]),
		shu(["shan:club:2", "shan:heart:3", "shan:diamond:4", "shan:spade:5"]),
	], { ...skill("shiduo"), handNames: ["shan", "shan"] }, { 2: { handNames: ["shan"] } }),
	scene("夏侯徽识度小点时保留手牌", [
		jin("xiahouhui", ["shan:diamond:2"]),
		shu(["shan:club:3", "shan:heart:4", "shan:diamond:5"]),
	], { ...skill("shiduo", 0), hand: ["shan:diamond"] }, { 2: { handNames: ["shan", "shan", "shan"] } }),
	scene("张虎乐綝果毅用杀支付让敌方交出末闪", [
		jin("zhanghuyuechen", ["sha:spade"]),
		shu(["shan:diamond"]),
	], { ...skill("guoyi"), hand: ["shan:diamond"], useTargets: [] }, { 2: { hand: [], hp: 4 } }),
	scene("张虎乐綝果毅不弃最后的闪压制友方", [
		jin("zhanghuyuechen", ["shan:diamond"], { hp: 1 }),
		seat("gz_hanjin_jin_jiachong", "gz_hanjin_jin_zhanghua", "jin", ["shan:club"]),
	], { ...skill("guoyi", 0), hand: ["shan:diamond"] }, { 2: { hand: ["shan:club"] } }),
	scene("司马昭挟征令多牌敌方对另一敌方出杀", [
		jin("simazhao"),
		shu(["sha:spade", "sha:club", "sha:heart", "sha:diamond", "sha:spade:9"]),
		wei(),
	], { ...skill("xiezheng"), awakened: ["gz_hanjin_jin_xiezheng"] }, {
		2: { handNames: ["sha", "sha", "sha"], useTargets: [["sha", 3]] },
		3: { hp: 3 },
	}),
	scene("张华风物给同势力出杀机会并排除对手", [
		jin("zhanghua"),
		seat("gz_hanjin_jin_xiahouhui", "gz_hanjin_jin_simashi", "jin", ["sha:spade"]),
		shu(["sha:club"], { hp: 4 }),
	], skill("fengwu"), {
		2: { hand: [], useTargets: [["sha", 3]], hp: 4 },
		3: { hand: ["sha:club"], useTargets: [], hp: 2 },
	}),
	scene("马隆锋械拿敌方八卦并由自己实际出杀", [
		malong(["jueying:spade"]),
		shu([], { equip: ["bagua:club"] }),
		wei(),
	], { equip: ["bagua:club"], useTargets: [["sha", 2]] }, {
		2: { equip: ["jueying:spade"], hp: 3 }, 3: { hp: 4 },
	}),
	scene("马隆锋械保留高值装备且不交换友方装备", [
		malong(["bagua:club"]),
		seat("gz_hanjin_jin_zhanghua", "gz_hanjin_jin_simashi", "jin", [], { equip: ["zhuge:diamond"] }),
		shu(),
	], { equip: ["bagua:club"], useTargets: [] }, {
		2: { equip: ["zhuge:diamond"], hp: 4 }, 3: { hp: 4 },
	}),
];
