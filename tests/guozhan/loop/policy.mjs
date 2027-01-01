// All features use just the public projection below. Neither a case ID nor
// the preferred move is part of this interface. Zero is the native ranking.
const registry = {
	reserve: ["限定·留待后用", "每次发动取 −1"],
	urgent: ["限定·救急", "有低血且手牌不足两张的受益人"],
	full: ["限定·资源充足", "所有补牌对象手牌至少三张时 −1"],
	opening: ["限定·攻击窗口", "明牌无闪的攻击目标数"],
	dodge: ["杀·已知闪", "有明闪时 −1"],
	wine: ["杀·濒死自救酒", "一血且有明酒时 −1"],
	finish: ["杀·一血目标", "一血"],
	exposed: ["杀·空手", "零手牌"],
	burst: ["乐·连弩多杀", "装备连弩且明杀至少两张"],
	refill: ["乐·无中生有", "有明无中"],
	tempo: ["乐·翻面延后", "已翻面时 −1"],
	pressure: ["乐·可见伤害锦囊", "明决斗、南蛮和万箭的总张数"],
	medicine: ["拆取·唯一明桃", "手牌仅一张明桃"],
	weapon: ["拆取·诸葛连弩", "装备连弩"],
	vine: ["杀·火攻藤甲", "本次为火杀且装备藤甲"],
	wound: ["杀·压至濒危", "两血"],
	armed: ["杀·破甲威胁", "装备青釭剑"],
	flurry: ["杀·连发威胁", "装备连弩且明杀至少两张"],
	awake: ["杀·行动窗口", "已翻面时 −1"],
	duelAnswer: ["决斗·可响应", "有明杀时 −1"],
	duelKill: ["决斗·收割", "一血且无明酒"],
	duelBurst: ["决斗·连弩", "装备连弩"],
	duelDraw: ["决斗·续航", "有明无中"],
	duelWine: ["决斗·续命", "一血且有明酒时 −1"],
	volume: ["乐·手牌压力", "手牌数除以四，最多一"],
	disrupt: ["乐·控牌", "有明拆或明顺"],
	drunk: ["乐·酒杀", "有明酒及明杀"],
	lock: ["乐·延时威胁", "有明乐"],
	repeat: ["乐·弃牌压力", "手牌数超过体力"],
	armor: ["拆取·八卦", "装备八卦阵"],
	stealDraw: ["拆取·过牌", "有明无中"],
	stealWine: ["拆取·自救酒", "一血且有明酒"],
	counterplay: ["拆取·锦囊反制", "有明拆或明顺"],
	volley: ["拆取·群伤", "有明南蛮或明万箭"],
};
export const keys = Object.keys(registry);
export const axes = Object.fromEntries(keys.map(k => [k, registry[k][0]]));
export const formulas = Object.fromEntries(keys.map(k => [k, registry[k][1]]));
export const defaults = Object.fromEntries(keys.map(k => [k, 0]));
export function features(card, { hp, known, count, bow, turned, equip = [] }) {
	const has = name => known.includes(name);
	const many = bow && known.filter(c => c === "sha").length >= 2;
	const rescue = hp === 1 && has("jiu");
	const control = has("guohe") || has("shunshou");
	const f = { ...defaults };
	if (card === "sha" || card === "fire") {
		f.dodge = has("shan") ? -1 : 0;
		f.wine = rescue ? -1 : 0;
		f.finish = Number(hp === 1);
		f.exposed = Number(!count);
		f.vine = Number(card === "fire" && equip.includes("tengjia"));
		f.wound = Number(hp === 2);
		f.armed = Number(equip.includes("qinggang"));
		f.flurry = Number(many);
		f.awake = turned ? -1 : 0;
	} else if (card === "juedou") {
		f.duelAnswer = has("sha") ? -1 : 0;
		f.duelKill = Number(hp === 1 && !has("jiu"));
		f.duelBurst = Number(bow);
		f.duelDraw = Number(has("wuzhong"));
		f.duelWine = rescue ? -1 : 0;
	} else if (card === "lebu") {
		f.burst = Number(many);
		f.refill = Number(has("wuzhong"));
		f.tempo = turned ? -1 : 0;
		f.pressure = known.filter(c => ["juedou", "nanman", "wanjian"].includes(c)).length;
		f.volume = Math.min(count / 4, 1);
		f.disrupt = Number(control);
		f.drunk = Number(has("jiu") && has("sha"));
		f.lock = Number(has("lebu"));
		f.repeat = Number(count > hp);
	} else if (["guohe", "shunshou"].includes(card)) {
		f.medicine = Number(count === 1 && has("tao"));
		f.weapon = Number(bow);
		f.armor = Number(equip.includes("bagua"));
		f.stealDraw = Number(has("wuzhong"));
		f.stealWine = Number(rescue);
		f.counterplay = Number(control);
		f.volley = Number(has("nanman") || has("wanjian"));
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

export function limitedFeatures({ recipients, foes }) {
	return { ...defaults, reserve: -1,
		urgent: Number(recipients.some(p => p.hp <= 2 && p.cards.length < 2)),
		full: recipients.length && recipients.every(p => p.cards.length >= 3) ? -1 : 0,
		opening: foes.filter(p => !p.cards.includes("shan")).length };
}
