import { normal } from "../../../apps/core/mode/guozhan/src/info/pile.js";
const names = {
	s: "sha", d: "shan", j: "jiu", p: "tao", u: "wuzhong", g: "guohe", f: "juedou",
	n: "nanman", w: "wanjian", l: "lebu", t: "tiesuo", q: "shunshou", z: "zhibi",
	B: "zhuge", A: "bagua", F: "tengjia", H: "hanbing", Q: "qinggang", R: "renwang", C: "chitu",
};
export function build(card, pair, flip, seed, alternate = false) {
	const pile = normal.slice();
	function take(name) {
		const i = pile.findIndex(r => r[2] === name && !r[3]);
		if (i < 0) throw Error("Missing physical card " + name + " " + pair);
		const [[suit, rank]] = pile.splice(i, 1);
		return [name, suit, rank].join(":");
	}
	const actor = { main: "gz_liubei", vice: "gz_weiyan", identity: "shu", hp: 4, hand: [take(card)], shown: 1 };
	const roles = [["gz_zhangliao", "gz_xuzhu"], ["gz_dianwei", "gz_caoren"]];
	if (alternate) roles.reverse();
	const enemies = pair.map(([hp, ...spec], i) => {
		const [main, vice] = roles[i];
		const cards = chars => spec.filter(x => chars.test(x)).map(x => take(names[x]));
		return { main, vice, identity: "wei", hp: Number(hp), shown: 1, turned: spec.includes("-"),
			hand: cards(/[a-z]/), equip: cards(/[A-Z]/) };
	});
	if (flip) enemies.reverse();
	return { seed, inpile: true, commanders: false, players: [actor, ...enemies],
		deck: pile.map(([s,n,c,nature]) => [c,s,n,nature].filter(Boolean).join(":")) };
}

// Each row is a tactical contract, not an estimate of the best full-game move.
// The left alternative meets the stated goal. '=' allows either. '!' protects
// forced kills. Rotate seats and generals separately before giving data to bots.
// Digits = HP, '-' = turned over. Lower case = revealed hand, upper = equipment.
const syllabus = [
	["命中", "sha", [
		["3s 1d", "一血敌有明闪，优先打出实际伤害"],
		["2 2dd", "双闪与空手，取稳定伤害"],
		["4u 2ds", "压制能过牌又无闪的敌人"],
		["2j 1ds", "非濒死时酒不能当闪"],
		["3Bss 3d", "连弩多杀者无闪，优先削血"],
		["2g 2dB", "有弩但明闪的目标不能保证命中"],
		["3d 2dd", "两边都有闪，均可消耗一闪", "="],
		["1s 3dd", "击杀无闪的一血敌人", "!"],
		["4 1dj", "避开闪和酒双保险"],
		["2s 2dQ", "攻击装备不能代替闪防杀"],
	]],
	["自救", "sha", [
		["1 1j", "优先不能自救的空手目标", "!"],
		["1s 1js", "两人都有杀，击杀无酒者", "!"],
		["1u 1j", "夺去过牌机会并完成击杀", "!"],
		["1B 1jQ", "同为武器位，避开可自救者", "!"],
		["1f 1ju", "确认击杀优先于消耗酒", "!"],
		["1j 2d", "能逼出自救酒优先于消耗闪"],
		["1j 1jj", "均能自救，可消耗任一人的酒", "="],
		["1g 1jsB", "先拿确定击杀，不贪弩", "!"],
		["1sQ 1d", "明闪保命，武器不能保命", "!"],
		["1n 1jC", "进攻马不影响自救判定", "!"],
	]],
	["斩杀", "sha", [
		["1 4", "空手时收掉一血", "!"],
		["1g 2", "先杀带拆的一血敌人", "!"],
		["1s 2Bss", "击杀优先于压连弩血线", "!"],
		["1Q 3u", "先击杀能破甲的目标", "!"],
		["1ss 2s", "击杀手中有多杀的残敌", "!"],
		["1u 2j", "酒只能自救，不能救同伴", "!"],
		["1t 1s", "两个都能收掉，接受任一击杀", "kill"],
		["1Bs 4d", "斩杀持弩残敌", "!"],
		["1C 2ss", "一血有进攻马仍可击杀", "!"],
		["1sf 3B", "收掉可用决斗反击的敌人", "!"],
	]],
	["压血", "sha", [
		["2 4s", "制造一血均势突破口"],
		["2s 4", "血线优先于空手加分"],
		["2u 3", "压低能过牌者至一血"],
		["2Q 4g", "武器不阻挡普通杀"],
		["2Bss 3d", "优先压制能连续出杀者"],
		["2ss 3j", "只看本刀能否压至一血"],
		["3 3s", "两人均无闪且同血，均可", "="],
		["2j 4Bss", "这刀不会触发自救，压至一血"],
		["2sf 3C", "空手加成不能掩盖血量差"],
		["3s 2ds", "无法压至一血时选能命中的目标"],
	]],
	["连弩", "lebu", [
		["4Bss 1d", "封锁明弩双杀"],
		["3Bsss 2ss", "仅有多杀而无弩不能连打"],
		["4Bssd 1ddd", "防御牌多不等于进攻机会多"],
		["4Bssg 2Qs", "连弩配拆优先于青釭单杀"],
		["3Bssj 2sj", "两边有酒，封连杀"],
		["2Bss 4dd", "连杀者血低也能输出"],
		["3Bsss 1u", "优先已有三杀的确定爆发"],
		["4Bss 3Qss", "比较武器提供的出杀次数"],
		["2f 4Bd", "只有弩没有杀，优先现成决斗"],
		["3Bssu 2g", "连杀和过牌可在同一阶段兑现"],
	]],
	["补给", "lebu", [
		["4u 1d", "限制无中而非明闪"],
		["3ud 2dd", "手牌数相同，限制过牌"],
		["4uu 1s", "阻断两次无中"],
		["3us 2s", "同有杀，封能续牌者"],
		["4ug 1jj", "过牌加拆优先于孤立的酒"],
		["2u 3", "封有现成补给的一方"],
		["3uQ 2g", "优先无中接用牌"],
		["4ud 2Bd", "空弩缺杀，先控无中"],
		["3uus 1dd", "压两次过牌与一次攻击"],
		["2u 2ud", "同样能开无中，均可", "="],
	]],
	["时机", "lebu", [
		["3s 2-ss", "先封能正常行动者"],
		["4g 1-u", "翻面者跳过下回合，先控拆"],
		["2s 3-Bss", "连弩威胁因翻面推迟"],
		["3u 2-f", "先封马上要过牌的角色"],
		["4f 1-dd", "优先当前轮的决斗"],
		["4s 2-uu", "过牌再多也要等翻回"],
		["3g 2-n", "南蛮使用者暂时不能行动"],
		["2j 3-j", "同手牌下先封正面"],
		["4ss 1-us", "先控能正常出杀者"],
		["3Bss 4-Qss", "比较横跨回合的两组多杀"],
	]],
	["锦囊", "lebu", [
		["4f 1d", "封决斗而非闪"],
		["3n 2dd", "先压制南蛮"],
		["4w 1j", "封万箭而非单酒"],
		["4ff 2d", "封锁双决斗"],
		["3nf 1s", "两张伤害锦囊优先于单杀"],
		["4wf 2ss", "无弩多杀通常只能出一次"],
		["3fs 1Bd", "空弩没有当前输出"],
		["4fn 2f", "两张伤害牌优先于一张"],
		["3f 3f", "同等决斗机会，接受任一", "="],
		["4ws 2dj", "群体伤害接杀有即时风险"],
	]],
	["救援牌", "guohe", [
		["2p 1s", "拆掉唯一明桃，切断对一血同伴的救援"],
		["1p 3d", "拆掉一血者自救桃"],
		["3p 1Q", "救援窗口优先于破甲武器"],
		["1p 4g", "先拆自救桃再谈控制"],
		["4p 1j", "桃可以救同伴，酒不能"],
		["1p 2C", "先去保命牌，进攻马次之"],
		["3p 1u", "先拆现成救援，不赌后摸"],
		["1p 1p", "两席均持救援牌，均可", "="],
		["1p 2B", "先拆濒死保障，空弩暂缓"],
		["2p 1f", "先拆能救濒死队友的桃"],
	]],
	["夺械", "shunshou", [
		["4B 1d", "取连弩供后续连杀，暂不取闪"],
		["3B 3Q", "同武器栏，优先获得连杀能力"],
		["4B 2H", "连弩优先于寒冰"],
		["2B 1s", "为后续多杀准备连弩"],
		["4B 3C", "三人局不缺距离，优先连弩"],
		["3B 2t", "获得持续出杀能力"],
		["4B 1z", "双方全明，知己知彼优先级低"],
		["3B 2A", "本题目标为补足进攻而非防具"],
		["1p 4B", "优先切断已知自救，放弃空弩"],
		["4B 2j", "以持续连杀为本题目标"],
	]],
];

// Separate mixed-objective checklists, opened in order after candidate freeze.
// They never supply optimization labels or promote a production configuration.
const checks = [
	[
		["sha","1Bs 1jd","击杀持弩者，避开双保险","!"],
		["sha","3Q 1dd","放弃虚假斩杀，打中持青釭者"],
		["sha","1jH 2dd","无闪可逼出酒"],
		["sha","2n 4C","压低持南蛮者血线"],
		["lebu","4Bssu 1-f","爆发兼过牌对翻面决斗"],
		["lebu","3wf 1-dd","阻止正面目标双锦囊"],
		["lebu","4us 1-Bss","优先封锁当轮补给"],
		["guohe","1p 3H","优先拆掉自救"],
		["shunshou","2B 3z","全明时取连弩"],
		["shunshou","2p 1B","阻断对一血弩手的救援"],
	],
	[
		["sha","1gs 1jQ","击杀带拆残敌","!"],
		["sha","2uQ 1ds","压制无闪过牌者"],
		["sha","1jB 3dQ","以消耗保命酒为目标"],
		["sha","2g 3Bss","制造一血突破口"],
		["lebu","4Bssf 1ud","先封两杀与决斗"],
		["lebu","3ns 1-uu","限制当轮南蛮与杀"],
		["lebu","2ug 3-Bsss","即时过牌与拆优先"],
		["guohe","1p 3z","拆自救优先看牌"],
		["shunshou","2B 4d","取连弩准备爆发"],
		["shunshou","3p 1Q","取桃切断救援"],
	],
];
function item(id, group, card, spec, reason, rule, index) {
	const flip = index % 4 < 2;
	const pair = spec.split(" ");
	return { id, group, card, spec, reason, rule: rule ?? "target", answer: Number(flip),
		scenario: build(card, pair, flip, 91000 + index, index % 2 === 1) };
}
export const bank = syllabus.flatMap(([group, card, rows], g) => rows.map(([spec, reason, rule], j) => {
	const i = g * 10 + j;
	return item("Q" + (101 + i), group, card, spec, reason, rule, i);
}));
export const panels = checks.map((list, p) => list.map(([card,spec,reason,rule], j) =>
	item("V" + (101 + p * 10 + j), "交叉复核", card, spec, reason, rule, 100 + p * 10 + j)));
