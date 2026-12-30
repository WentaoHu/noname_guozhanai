// Frozen public ordinary generals and small legal card list. Only the selected
// target and subsequent draw are tested; no combat strategy improvement claim.
const base = {
	seed: 421, deck: ["sha:spade:7", "shan:heart:2", "tao:heart:3", "sha:club:4", "sha:diamond:5", "shan:diamond:6", "sha:spade:8", "sha:club:9"],
	decisions: [], bots: "all",
	players: [
		{ main: "gz_caocao", vice: "gz_zhangliao", identity: "wei" },
		{ main: "gz_liubei", vice: "gz_guanyu", identity: "shu" },
		{ main: "gz_sunquan", vice: "gz_ganning", identity: "wu" },
	],
	expect: { main: "gz_caocao", vice: "gz_zhangliao" },
};
const scenario = (name, options, target, aiReproGroup, extraRandom = false) => ({
	...base, name: "AI-02 " + name, aiReproGroup,
	aiExperiment: { seed: base.seed, strategy: "baseline", leg: 0, trace: true, shuffleDeck: true, ...options },
	action: { type: "ai02ChooseTarget", player: 1, target, extraRandom },
});

export const scenarios = [
	...[1, 2, 3].map(run => scenario("01 same seed #" + run, {}, 3, "baseline")),
	scenario("02 extra AI random draw must not alter next card", {}, 3, "baseline", true),
	scenario("03 tracing disabled", { trace: false }, 3, "baseline"),
	scenario("01 different seed", { seed: 422 }, 3, "other-seed"),
	scenario("06 test policy low-positive", { strategy: "low-positive" }, 2, "low-positive"),
	scenario("06 swapped assignment leg 0", { compare: "low-positive", leg: 0 }, 2, "swapped-0"),
	scenario("06 swapped assignment leg 1", { compare: "low-positive", leg: 1 }, 3, "swapped-1"),
];
