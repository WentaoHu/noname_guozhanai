import { seat, deck } from "./ai14.test.mjs";

// AI02 run 53123980690, hanjin game 2, event 4286. Only the
// first ally is selected. The second target list has no hostile seats.
export const scenarios = [{
	name: "缔盟选第二人时没有非友方",
	players: [
		seat("wu", "zhoutai", "re_lusu", { hand: ["shan:diamond:8"] }),
		seat("wu", "sunjian", "xusheng"),
		seat("wu", "lingtong", "ganning", { hand: ["shan:heart:2"] }),
	],
	seed: 521, bots: "all", decisions: [], inpile: true, commanders: false, deck,
	action: { type: "dimengEmpty", player: 1 }, expect: { main: "gz_zhoutai" },
}];
