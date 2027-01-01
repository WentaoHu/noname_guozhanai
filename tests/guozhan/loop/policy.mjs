// Only public target attributes enter the policy. Labels, case keys and deck
// order stay in Node. Zero weights preserve the Common AI target ranking.
export const axes = {
	dodge: "杀·已知闪",
	wine: "杀·濒死自救酒",
	finish: "杀·一血目标",
	exposed: "杀·空手",
	burst: "乐·连弩多杀",
	refill: "乐·无中生有",
	tempo: "乐·翻面延后",
	pressure: "乐·可见伤害锦囊",
	medicine: "拆取·唯一明桃",
	weapon: "拆取·诸葛连弩",
};
export const keys = Object.keys(axes);
export const defaults = Object.fromEntries(keys.map(k => [k, 0]));
export function features(card, { hp, known, count, bow, turned }) {
	const has = name => known.includes(name);
	const f = { ...defaults };
	if (card === "sha") {
		f.dodge = -Number(has("shan"));
		f.wine = -Number(hp === 1 && has("jiu"));
		f.finish = Number(hp === 1);
		f.exposed = Number(!count);
	} else if (card === "lebu") {
		f.burst = Number(bow && known.filter(c => c === "sha").length >= 2);
		f.refill = Number(has("wuzhong"));
		f.tempo = -Number(turned);
		f.pressure = known.filter(c => ["juedou", "nanman", "wanjian"].includes(c)).length;
	} else if (["guohe", "shunshou"].includes(card)) {
		f.medicine = Number(count === 1 && has("tao"));
		f.weapon = Number(bow);
	} else throw Error("Unsupported card");
	return f;
}
export function validate(w) {
	if (Object.keys(w).length !== keys.length || !keys.every(k => Number.isInteger(w[k]) && Math.abs(w[k]) <= 4)) throw Error("Invalid policy");
}
// Scale both targets by the same positive factor. One step = 1/4 of
// the largest absolute native score (floor 1), preserving native ties.
export function scores(choices, weights) {
	validate(weights);
	const unit = Math.max(1, ...choices.map(c => Math.abs(c.base))) / 4;
	return choices.map(c => c.base + unit * keys.reduce((sum, k) => sum + weights[k] * c.f[k], 0));
}
