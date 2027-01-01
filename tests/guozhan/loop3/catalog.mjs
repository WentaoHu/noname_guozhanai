import { bank } from "../loop/bank.mjs";
import { accepts } from "../loop/grade.mjs";
import { digest } from "../loop/collect.mjs";
import { adapt } from "./decks.mjs";

export const remainingSkills = [
	"gz_niepan","luanwu","gz_han_weitun","gz_hanjin_jin_yimie","gz_hanjin_jin_xiezheng",
	"gz_hanjin_jin_zhouting","gz_hanjin_jin_duoqi","gz_hj_chuanzheng","yongjin","gz_hj_xiongsuan",
	"gz_han_fenxin","gz_hj_jianglue","gz_fengying","gz_bq_xianzhou","gz_bc_xingwu",
	"gz_bc_jiguo","gz_bc_huilan","gz_bc_youhua","gz_bc_huhu","gzduwu",
];

// Deliberately exclude seed, seat order, unseen identities and draw pile.
// A tactical question and its two physical realizations have one key.
export function visibleKey(q) {
	const cards = list => (list ?? []).map(c => c.split(":")[0]).sort();
	const [actor,...others] = q.scenario.players.map(p =>
		JSON.stringify([p.identity,p.hp,!!p.turned,!!p.linked,cards(p.hand),cards(p.equip)]));
	return digest([q.skill || q.card,actor,others.sort()]);
}

export function directed(q) {
	const choices = q.skill ? ["保留","发动"] : ["座位2","座位3"];
	const other = adapt(q,"hanjin");
	return { id:q.id, mother:visibleKey(q), family:q.group, observer:1, visible:q.scenario.players,
		legal:choices, accepted:choices.filter((_,i) => accepts(q,i)), objective:q.reason,
		forbidden:"选择集外或未满足结算判据", settlement:q.rule, evidence:"loop/grade.mjs",
		decks:{ normal:"V2.2", hanjin:other.unavailable ?? "待复核" } };
}

const shapes = {
	8:["4v3v1","4v2v2","3v3v2","3v2v2v1","2v2v2v2"],
	7:["4v2v1","3v3v1","3v2v2","3v2v1v1"], 6:["4v1v1","3v2v1","3v1v1v1","2v2v2"],
	5:["3v1v1","2v2v1","2v1v1v1"], 4:["2v1v1","2v2","1v1v1v1"], 3:["1v1v1","2v1"],
};
export function backlog() {
	const out = [];
	function add(count, subject, family, dependency, variants, extra = {}) {
		for (let i=0; i<count; i++) out.push({ id:"L" + (1101+out.length), status:"pending",
			subject, family, dependency, window:variants[i % variants.length], ...extra });
	}
	for (const [alive,total] of [[8,200],[7,200],[6,200],[5,150],[4,150],[3,100]]) {
		const start = out.length;
		for (const [shape,n] of [["4v3v1",30],["4v2v2",30],["3v2v1",10],["2v1v1",10]]) {
			if (shapes[alive].includes(shape)) add(n,"大局观","跨势力出桃","AI-16",["救援","留桃"],{alive,shape});
		}
		if (alive > 3) add(20,"大局观",["保护输出","保护供牌","高代价","第三方反应","真人队友"][8-alive],
			"AI-16",["救援","放弃"],{alive,core:true});
		add(total - (out.length-start),"大局观","战略意图","AI-16",shapes[alive],{alive});
	}
	for (const family of ["铁索","勠力同心","酒与属性传导","南蛮","万箭"]) {
		add(100,"蓄爆",family,"AI-18",["发动","保留","中止"]);
	}
	for (const family of ["印牌时机","移除代价"]) add(100,"不可逆",family,"AI-19",["实体牌","印牌","保留"]);
	for (const skill of remainingSkills) add(2,"不可逆",skill,"真实注册及窗口核对",["合法决策","反例或后续选择"]);
	add(260,"不可逆","按有效机会再分配","窗口清点",["未分配"]);
	return out;
}
export function catalog() {
	return { development:bank.map(directed), pending:backlog() };
}
