// A single public seat changes sides. Neither principal can pay four cards
// to undo the flip, so the two drawn cards identify the actual recipient.
const hero = (identity, main, vice, hp, hand = []) => ({
	main: "gz_" + main, vice: "gz_" + vice, identity, hp, shown: 1, hand,
});
const wei = hero("wei", "caopi", "dianwei", 4);
const shu = hero("shu", "zhangfei", "guanyu", 4);
const wu = hero("wu", "sunquan", "lvmeng", 4, ["sha:club:3"]);
const deck = ["shan:diamond:8", "tao:heart:4"];
export const scenarios = [
	hero("shu", "liubei", "huangzhong", 1),
	hero("wu", "ganning", "sunjian", 1),
].map(partner => {
	const pressShu = partner.identity === "shu";
	return {
		name: "AI-07 曹丕放逐 " + (pressShu ? "压制两人蜀方，放过手牌更多的孙权" : "吴方增援后改选孙权"),
		players: [wei, shu, wu, partner], deck, seed: 521, bots: "all", decisions: [],
		action: { type: "damage", player: 2, target: 1 },
		expectPlayer: 1, expect: { hp: 3, skills: { gz_fangzhu: 1 } },
		expectSeats: {
			2: { handNames: pressShu ? ["shan", "tao"] : [] },
			3: { handNames: pressShu ? ["sha"] : ["sha", "shan", "tao"] },
			4: { handNames: [] },
		},
	};
});
