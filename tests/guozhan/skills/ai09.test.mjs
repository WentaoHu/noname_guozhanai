export const scenarios = ["liubei", "zhaoyun"].map((general, i) => ({
	name: "AI-09 朱灵急陷 " + (i ? "龙胆可将明杀当闪，保命放弃" : "唯一手牌为明杀，安全发动"),
	players: [
		{ main: "gz_zhuling", vice: "gz_caoren", identity: "wei", shown: 1, hp: 1 },
		{ main: "gz_" + general, vice: "gz_zhangfei", identity: "shu", shown: 1, hp: 4, hand: ["sha:club:3"] },
	],
	seed: 521, commanders: false, inpile: true, bots: "all", decisions: [],
	deck: ["shan:heart:2", "shan:diamond:2", "shan:diamond:3", "shan:heart:8"],
	action: { type: "shownRush", player: 1 },
	expect: { hp: 1, skills: { gz_bc_jixian: 1 - i } },
	expectSeats: { 2: { hp: 3 + i, hand: ["sha:club"] } },
}));
