import { scenarios as controls } from "./ai-experiment.test.mjs";

// Same engine action and subsequent draw as the AI-02 baseline, with eight
// seats. AI-02's reproducibility check also compares these four full digests.
const base = controls[0];
const players = [...base.players,
	{ main: "gz_lvbu", vice: "gz_diaochan", identity: "qun" },
	{ main: "gz_guojia", vice: "gz_xuzhu", identity: "wei" },
	{ main: "gz_zhangfei", vice: "gz_zhaoyun", identity: "shu" },
	{ main: "gz_zhouyu", vice: "gz_huanggai", identity: "wu" },
	{ main: "gz_re_yuanshao", vice: "gz_jiaxu", identity: "qun" },
];
export const scenarios = [
	["control", "baseline"], ["same", "baseline"], ["different", "low-positive"], ["error", "shadow-error"],
].map(([probe, compare]) => ({
	...base, players, name: "AI-02D Shadow " + probe, aiReproGroup: "eight-shadow",
	shadowProbe: probe === "control" ? null : probe,
	aiExperiment: { ...base.aiExperiment, compare, shadow: probe !== "control", assignments: players.map(() => "baseline") },
}));
