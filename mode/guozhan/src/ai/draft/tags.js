// An annotation applies only to this edition AND this printed skill.
// Resource matches are directional. A conflict describes competing options,
// not a rule that forbids either action.
export const tags = {
	gz_guanyu: { gz_wusheng: { supply: "sha", competes: "red" } },
	gz_zhaoyun: { gz_longdan: { supply: "sha" } },
	gz_zhangfei: { gz_paoxiao: { demand: "sha" } },
	gz_sp_zhugeliang: { huoji: { competes: "red" } },
	gz_simayi: { gz_guicai: { supply: "judgment" } },
	gz_zhangjiao: { guidao: { supply: "judgment" } },
	gz_zhenji: { luoshen: { demand: "judgment" } },
	gz_xiahoudun: { gz_ganglie: { demand: "judgment" } },
	gz_caiwenji: { gz_qun_beige: { demand: "judgment" } },
	gz_zhangliao: { gz_tuxi: { competes: "draw-phase" } },
	gz_zhanghe: { gz_qiaobian: { competes: "draw-phase", demand: "cards" } },
	gz_xuzhu: { gz_luoyi: { demand: "cards" } },
	gz_yuejin: { gz_xiaoguo: { demand: "cards" } },
	gz_liubei: { gz_rende: { demand: "cards" } },
	gz_lingtong: { yongjin: { supply: "lose-equip" }, xuanlve: { demand: "lose-equip" } },
	gz_lvfan: { gz_hj_diaodu: { supply: "lose-equip" } },
	gz_wuguotai: { ganlu: { supply: "lose-equip" } },
	gz_sunquan: { gz_zhiheng: { supply: "lose-equip" } },
	gz_sunshangxiang: { gz_xiaoji: { demand: "lose-equip" }, gz_jieyin: { demand: "cards" } },
	gz_huanggai: { gz_zhaxiang: { supply: "cards" } },
	gz_zhouyu: { gz_yingzi: { supply: "cards" }, gz_fanjian: { slot: 0 } },
	gz_zhugeliang: { gz_guanxing: { supply: "topdeck" }, gz_kongcheng: { slot: 0 } },
	gz_huangyueying: { gz_jizhi: { demand: "topdeck" } },
	gz_caocao: { gz_jianxiong: { supply: "damaged" } },
	gz_caopi: { gz_fangzhu: { supply: "damaged" } },
	gz_guojia: { gz_yiji: { demand: "damaged" } },
	gz_xunyu: { gz_jieming: { demand: "damaged" } },
	gz_han_liuxie: { gz_han_mizhao: { demand: "cards" } },
	gz_han_wangyun: { gz_han_lianji: { demand: "cards" }, gz_han_dingzhu: { slot: 1 } },
	gz_han_wangrong: { gz_han_minsi: { supply: "cards" } },
	gz_jiangwei: { gz_hj_tianfu: { slot: 0 }, gz_hj_chengzhi: { slot: 1, demand: "topdeck" } },
	gz_guohuai: { gz_hj_pigong: { slot: 0 }, gz_hj_pingyu: { slot: 1 } },
	gz_han_luzhi: { gz_han_beikou: { slot: 0 }, gz_han_xiuti: { slot: 1 } },
	gz_sunce: { gz_hj_hunshang: { slot: 1 } },
	gz_lukang: { gz_hj_jueyan: { slot: 0, supply: "cards" } },
	gz_jiangwan: { gz_hj_beiwu: { supply: "lose-equip" } },
	gz_bq_chenqun: { gz_bq_pindi: { demand: "cards" } },
	gz_bq_caifuren: { gz_bq_xianzhou: { supply: "lose-equip" } },
	gz_bq_handang: { gz_bq_gongqi: { supply: "lose-equip" } },
	gz_bq_sunhao: { gz_bq_canshi: { supply: "cards" } },
	gz_tangzi: { gz_bc_fuhai: { supply: "lose-equip" } },
	gz_re_xushu: { gz_bc_xibie: { slot: 1 } },
	gz_bc_duangui: { gz_bc_jiejun: { supply: "cards" } },
	gz_panjun: { gz_bc_guanwei: { demand: "cards" } },
	gz_xf_sufei: { gz_bc_shujian: { demand: "cards" } },
	gz_zhuling: { gz_bc_jixian: { supply: "cards" } },
	// 晋标准：限定技消耗后退出估值，顺流只在副将槽生效。
	gz_hanjin_jin_simayan: { gz_hanjin_jin_chuitong: { supply: "equipment" }, gz_hanjin_jin_xingtu: { demand: "equipment" } },
	gz_hanjin_jin_simashi: { gz_hanjin_jin_tairan: { supply: "cards" } },
	gz_hanjin_jin_simazhao: { gz_hanjin_jin_zhaoran: { supply: "cards" }, gz_hanjin_jin_xiezheng: { demand: "basic" } },
	gz_hanjin_jin_jiachong: { gz_hanjin_jin_tongfa: { supply: "cards" }, gz_hanjin_jin_beishi: { demand: "cards" } },
	gz_hanjin_jin_yanghu: { gz_hanjin_jin_rouke: { supply: "elemental-sha" }, gz_hanjin_jin_shunliu: { slot: 1, demand: "elemental-sha" } },
	gz_hanjin_jin_wangyuanji: { gz_hanjin_jin_shiren: { supply: "cards" }, gz_hanjin_jin_xuxia: { demand: "cards" } },
	gz_hanjin_jin_xiahouhui: { gz_hanjin_jin_yishi: { supply: "cards" }, gz_hanjin_jin_shiduo: { demand: "cards" } },
	gz_hanjin_jin_simayi: { gz_hanjin_jin_quanbian: { supply: "topdeck" }, gz_hanjin_jin_zhouting: { demand: "topdeck" } },
	gz_hanjin_jin_zhangchunhua: { gz_hanjin_jin_shangshi: { demand: "cards" } },
	gz_hanjin_jin_zhanghuyuechen: { gz_hanjin_jin_guoyi: { demand: "basic" } },
	gz_hanjin_jin_yanghuiyu: { gz_hanjin_jin_ciwei: { demand: "cards" }, gz_hanjin_jin_hongxun: { supply: "cards" } },
	gz_hanjin_jin_wangjun: { gz_hanjin_jin_chengliu: { supply: "chain" }, gz_hanjin_jin_keqing: { demand: "chain" } },
	gz_hanjin_jin_wenyang: { gz_hanjin_jin_lvli: { supply: "cards" } },
	gz_hanjin_jin_shibao: { gz_hanjin_jin_qianqu: { demand: "sha" } },
	gz_hanjin_jin_zhanghua: { gz_hanjin_jin_fuli: { supply: "cards" }, gz_hanjin_jin_fengwu: { demand: "cards" } },
	// 阵势变权及分壁
	gz_hj_duyu: { gz_hj_sanchen: { supply: "cards" }, gz_hj_pozhu: { slot: 0, demand: "cards" }, gz_hj_wuku: { slot: 1, demand: "equipment" } },
	gz_hj_malong: { gz_hj_fengxie: { supply: "lose-equip" } },
	gz_qianhong: { gz_hj_lierong: { supply: "elemental-sha" }, gz_hj_qinbian: { demand: "cards" } },
	gz_wanghun: { gz_hj_zongrong: { demand: "chain" } },
	gz_xunxu: { gz_hj_yingzheng: { supply: "cards" }, gz_hj_bolv: { demand: "cards" } },
	gz_chenqian: { gz_hj_huru: { supply: "cards" }, gz_hj_wudu: { demand: "cards" } },
	gz_hj_weiguan: { gz_hj_chengxi: { supply: "cards" }, gz_hj_zhuizhu: { demand: "cards" } },
	gz_jiananfeng: { gz_hj_shangbai: { demand: "damaged" }, gz_hj_feilu: { demand: "cards" } },
	gz_hulie: { gz_hj_miluan: { demand: "cards" }, gz_hj_huihua: { supply: "cards" } },
	// 矢弩发
	gz_bq_hufen: { gz_bq_weihui: { slot: 0, supply: "cards" }, gz_bq_lianzhan: { slot: 1, demand: "sha" } },
	gz_bq_chengjichengcui: { gz_bq_yangdao: { demand: "weapon" }, gz_bq_chuming: { supply: "sha" } },
	gz_bq_mengguan: { gz_bq_jinu: { demand: "cards" }, gz_bq_tianshu: { demand: "judgment" } },
	gz_bq_lixiu: { gz_bq_tijun: { supply: "equipment" }, gz_bq_shizhong: { demand: "sha" } },
	gz_bq_simazhong: { gz_bq_chunzhi: { demand: "cards" }, gz_bq_lingduo: { supply: "damage-trick" } },
	// 不臣上中下
	gz_bc_liuyuan: { gz_bc_yueyuan: { demand: "cards" } },
	gz_bc_wangji: { gz_bc_qizhi: { supply: "cards" }, gz_bc_jinqu: { demand: "cards" } },
	gz_bc_qiaozhou: { gz_bc_huiming: { supply: "topdeck" }, gz_bc_jiguo: { demand: "cards" } },
	gz_bc_wuyan: { gz_bc_pingjiang: { demand: "cards" }, gz_bc_huilan: { demand: "sha" } },
	gz_bc_xiangxiu: { gz_bc_kongyin: { supply: "equipment" }, gz_bc_youhua: { demand: "cards" } },
	gz_bc_fugu: { gz_bc_huanchao: { supply: "cards" }, gz_bc_daxian: { demand: "cards" } },
	gz_bc_liushi: { gz_bc_gongqin: { supply: "cards" }, gz_bc_jiecao: { demand: "cards" } },
	gz_bc_luzhi: { gz_bc_weijing: { supply: "sha" }, gz_bc_qingzhong: { supply: "cards" } },
	gz_bc_luoxian: { gz_bc_jieshou: { supply: "cards" } },
	gz_bc_zhouchu: { gz_bc_chuhai: { demand: "sha" } },
	gz_bc_ruanji: { gz_bc_xingshen: { supply: "damaged" }, gz_bc_lishang: { demand: "cards" } },
	gz_bc_yangjun: { gz_bc_jiezhao: { demand: "cards" } },
	gz_bc_huyanshi: { gz_bc_hefu: { supply: "cards" }, gz_bc_yongyi: { demand: "damaged" } },
	gz_bc_simafu: { gz_bc_zhangding: { supply: "cards" }, gz_bc_tongjun: { demand: "cards" } },
	gz_bc_huoyi: { gz_bc_zhongjue: { demand: "cards" }, gz_bc_siju: { supply: "damaged" } },
	gz_bc_taohuang: { gz_bc_luyi: { demand: "cards" }, gz_bc_pofu: { supply: "cards" } },
	gz_bc_liuling: { gz_bc_youyou: { supply: "cards" }, gz_bc_huhu: { demand: "cards" } },
	gz_bc_yangyanyangzhi: { gz_bc_fuji: { supply: "cards" }, gz_bc_huomai: { demand: "cards" } },
	gz_bc_guohuai: { gz_bc_zhefu: { demand: "basic" }, gz_bc_yidu: { demand: "cards" } },
};

const supplyValue = { sha: 4, judgment: 4, "lose-equip": 4, cards: 3, topdeck: 3, damaged: 4, equipment: 3, basic: 3, "elemental-sha": 4, chain: 4 };
const conflicts = { red: -2, "draw-phase": -4 };
// Overrides change the value of an existing match. They cannot create one
// when a skill is absent, spent, disabled or in the wrong position.
const overrides = {
	"gz_wusheng:gz_paoxiao": 7,
	"gz_longdan:gz_paoxiao": 5,
	"gz_guicai:luoshen": 5,
	"gz_guicai:gz_ganglie": 3,
	"yongjin:gz_xiaoji": 5,
	"gz_hj_diaodu:gz_xiaoji": 5,
	"ganlu:xuanlve": 3,
};

export function contributions([main, deputy]) {
	if (!main || !deputy || !tags[main.id] || !tags[deputy.id]) return [];
	const effects = new Map();
	function match(from, to, slot) {
		for (const source of from.active) {
			const a = tags[from.id][source];
			if (!a) continue;
			for (const sink of to.active) {
				const b = tags[to.id][sink];
				if (!b) continue;
				if (a.supply && a.supply === b.demand) {
					const effectKey = a.supply;
					const manual = overrides[source + ":" + sink];
					const value = manual ?? supplyValue[effectKey];
					if (!effects.has(effectKey) || manual != null) {
						effects.set(effectKey, { source, sink, effectKey, slot, value, manual: manual != null });
					}
				}
				if (slot === 0 && a.competes && a.competes === b.competes) {
					const effectKey = a.competes;
					effects.set(effectKey, { source, sink, effectKey, slot, value: conflicts[effectKey] });
				}
			}
		}
	}
	match(main, deputy, 0);
	match(deputy, main, 1);
	return [...effects.values()];
}
