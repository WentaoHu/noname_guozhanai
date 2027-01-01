import { normal } from "../../../apps/core/mode/guozhan/src/info/pile.js";

const roster = {
	xiongyi: ["gz_mateng", "雄异"],
	gz_bq_chiyuan: ["gz_bq_handang", "驰援"],
	gz_qun_xiaoni: ["gz_hansui", "骁逆"],
};
// Two public conditions per row. The answer is kept outside the browser.
// h: active seat, a: allied seat, x/y: opponents. Digits are HP.
const families = [
	["xiongyi", "自身告急", 1, "自己低血缺牌，立即补牌", ["1","1s","1g","2","2s"], ["3d","4ss"]],
	["xiongyi", "同伴断粮", 1, "同伴低血空手，抢在敌方行动前补牌", ["3ss","4s","4ss","3sg","4sd"], ["1","2"]],
	["xiongyi", "双边充足", 0, "双方都健康且不缺手牌，保留", ["3ssd","4ssg","3dsg","4sdd","4ssd"], ["3dsj","4ssg"]],
	["xiongyi", "低血有备", 0, "自己有防御和救援，同伴手牌充足，保留", ["2ddp","2dsj","2dsp","2dgp","2ddj"], ["3dsg","4ssg"]],
	["gz_bq_chiyuan", "援助空手", 1, "同伴空手且低血，立即补充", ["3g","3s","4d","4sg","2sd"], ["1","2"]],
	["gz_bq_chiyuan", "救急无闪", 1, "受援者低血仅一张非防御牌", ["3sd","4s","3ss","2g","4sg"], ["1s","2g"]],
	["gz_bq_chiyuan", "援助过量", 0, "同伴健康且已有多张牌，留给下一次危机", ["2s","3g","4sd","3d","4ss"], ["3dsg","4ssdj"]],
	["gz_qun_xiaoni", "双线命中", 1, "两个敌人均无闪，争取双伤", ["2","2s","3g","3s","4g"], ["2g","3"]],
	["gz_qun_xiaoni", "破闪压血", 1, "一席可命中，另一席闪后仍有两张可拆", ["2","2s","3g","3s","4g"], ["2dsg","3dss"]],
	["gz_qun_xiaoni", "空耗双闪", 0, "两敌都有闪，闪后至多拆一张，保留", ["1d","1dd","2dd","3dd","4dd"], ["2d","4d"]],
];
const review = [
	["xiongyi", "复核团队余量", 0, "两人均有防御和补给，保留", ["3dsp","4ddp"], ["3dg","4ds"]],
	["gz_bq_chiyuan", "复核救急", 1, "一血同伴仅持进攻锦囊，立即补充", ["2gg","4dd"], ["1f","1n"]],
	["gz_qun_xiaoni", "复核双伤", 1, "两名携带进攻锦囊的敌人均无闪", ["2f","3f"], ["3n","4n"]],
];
function make(skill, group, answer, reason, left, right, n, prefix) {
	const pile = normal.slice();
	const attack = skill === "gz_qun_xiaoni", wu = skill === "gz_bq_chiyuan";
	const [main, card] = roster[skill];
	const names = { s: "sha", d: "shan", g: "guohe", j: "jiu", p: "tao", f: "juedou", n: "nanman" };
	function seat(main, vice, identity, spec) {
		const hand = [...spec.slice(1)].map(c => {
			const i = pile.findIndex(r => r[2] === names[c] && !r[3]);
			if (i < 0) throw Error("Card unavailable " + group + spec);
			const [[s, k, name]] = pile.splice(i, 1);
			return [name,s,k].join(":");
		});
		return { main, vice, identity, hp: Number(spec[0]), hand, equip: [], shown: 1 };
	}
	const players = [
		seat(main, wu ? "gz_ganning" : "gz_panfeng", wu ? "wu" : "qun", attack ? "3s" : left),
		seat("gz_zhangliao", "gz_xuzhu", "wei", attack ? left : "3s"),
		seat(...(wu ? ["gz_sunquan","gz_dingfeng","wu"] : ["gz_lvbu","gz_yanwen","qun"]), attack ? "3s" : right),
		seat("gz_dianwei", "gz_caoren", "wei", attack ? right : "3s"),
	];
	return { id: prefix + n, group, skill, answer, reason, card, rule: "limited", spec: left + " " + right,
		scenario: { skill, seed: 180000 + n, inpile: true, commanders: false, players,
			poolSettings: { packs: { guozhan_bingqing_nu: true, guozhan_default: true } },
			deck: pile.map(([s,k,c,t]) => [c,s,k,t].filter(Boolean).join(":")) } };
}
function expand(groups, n, prefix) {
	return groups.flatMap(([skill, group, answer, reason, a, b]) =>
		a.flatMap(x => b.map(y => make(skill, group, answer, reason, x, y, n++, prefix))));
}
export const limited = expand(families, 1001, "Q");
export const limitedReview = expand(review, 551, "V");
