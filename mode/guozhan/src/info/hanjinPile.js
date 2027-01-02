// 汉晋应变完整实体牌表：标准一、标准二、势备、EX。
// Each row is independent; same suit/rank in different partitions is intentional.
const partitions = {
	standard1: [
		["spade", 1, "juedou", null, []], // 决斗
		["heart", 1, "wanjian", null, []], // 万箭齐发
		["club", 1, "gz_hj_zouyu_fan", null, []], // 驺虞幡
		["diamond", 1, "wuxinghelingshan", null, []], // 五行鹤翎扇
		["spade", 2, "gz_hj_dragon_phoenix", null, []], // 飞龙夺凤
		["heart", 2, "shan", null, []], // 闪
		["club", 2, "tengjia", null, []], // 藤甲
		["diamond", 2, "shan", null, []], // 闪
		["spade", 3, "shuiyanqijunx", null, ["yingbian_zhuzhan", "yingbian_all"]], // 水淹七军
		["heart", 3, "wugu", null, []], // 五谷丰登
		["club", 3, "sha", null, []], // 杀
		["diamond", 3, "shan", null, []], // 闪
		["spade", 4, "gz_hj_sihai_liuqian", null, []], // 四海流钱
		["heart", 4, "tao", null, []], // 桃
		["club", 4, "sha", null, ["yingbian_kongchao", "yingbian_add"]], // 杀
		["diamond", 4, "yiyi", null, []], // 以逸待劳
		["spade", 5, "sha", null, []], // 杀
		["heart", 5, "chitu", null, []], // 赤兔
		["club", 5, "tongque", null, []], // 铜雀
		["diamond", 5, "guanshi", null, []], // 贯石斧
		["spade", 6, "sha", "ice", []], // 冰杀
		["heart", 6, "lebu", null, []], // 乐不思蜀
		["club", 6, "sha", "thunder", []], // 雷杀
		["diamond", 6, "gz_hj_luminous_pearl", null, []], // 定澜夜明珠
		["spade", 7, "sha", "ice", []], // 冰杀
		["heart", 7, "tao", null, []], // 桃
		["club", 7, "nanman", null, ["yingbian_fujia", "yingbian_remove"]], // 南蛮入侵
		["diamond", 7, "shan", null, ["yingbian_kongchao", "yingbian_draw"]], // 闪
		["spade", 8, "sha", "ice", []], // 冰杀
		["heart", 8, "dongzhuxianji", null, []], // 洞烛先机
		["club", 8, "sha", null, []], // 杀
		["diamond", 8, "shan", null, ["yingbian_kongchao", "yingbian_draw"]], // 闪
		["spade", 9, "sha", null, []], // 杀
		["heart", 9, "tao", null, []], // 桃
		["club", 9, "sha", null, []], // 杀
		["diamond", 9, "shan", null, []], // 闪
		["spade", 10, "sha", null, ["yingbian_canqu", "yingbian_add"]], // 杀
		["heart", 10, "sha", null, []], // 杀
		["club", 10, "sha", null, []], // 杀
		["diamond", 10, "sha", null, []], // 杀
		["spade", 11, "sha", null, ["yingbian_canqu", "yingbian_add"]], // 杀
		["heart", 11, "yiyi", null, []], // 以逸待劳
		["club", 11, "sha", null, []], // 杀
		["diamond", 11, "shan", null, []], // 闪
		["spade", 12, "zhangba", null, []], // 丈八蛇矛
		["heart", 12, "guohe", null, []], // 过河拆桥
		["club", 12, "zhujinqiyuan", null, ["yingbian_zhuzhan", "yingbian_all"]], // 逐近弃远
		["diamond", 12, "sha", null, []], // 杀
		["spade", 13, "wutiesuolian", null, []], // 乌铁锁链
		["heart", 13, "gz_hj_liulongcanjia", null, []], // 六龙骖驾
		["club", 13, "tiesuo", null, []], // 铁索连环
		["diamond", 13, "shan", null, []], // 闪
	],
	standard2: [
		["spade", 1, "shandian", null, []], // 闪电
		["heart", 1, "taoyuan", null, []], // 桃园结义
		["club", 1, "juedou", null, []], // 决斗
		["diamond", 1, "zhuge", null, []], // 诸葛连弩
		["spade", 2, "bagua", null, []], // 八卦阵
		["heart", 2, "chuqibuyi", null, ["yingbian_zhuzhan", "yingbian_add"]], // 出其不意
		["club", 2, "sha", null, []], // 杀
		["diamond", 2, "tao", null, []], // 桃
		["spade", 3, "zhujinqiyuan", null, ["yingbian_zhuzhan", "yingbian_all"]], // 逐近弃远
		["heart", 3, "chuqibuyi", null, ["yingbian_zhuzhan", "yingbian_add"]], // 出其不意
		["club", 3, "zhibi", null, []], // 知己知彼
		["diamond", 3, "shunshou", null, ["lianheng"]], // 顺手牵羊
		["spade", 4, "shuiyanqijunx", null, ["yingbian_zhuzhan", "yingbian_all"]], // 水淹七军
		["heart", 4, "sha", "fire", ["yingbian_canqu", "yingbian_damage"]], // 火杀
		["club", 4, "zhibi", null, []], // 知己知彼
		["diamond", 4, "sha", "fire", ["yingbian_canqu", "yingbian_damage"]], // 火杀
		["spade", 5, "gz_hj_linxiao_yuyu", null, []], // 临筱玉舆
		["heart", 5, "qilin", null, []], // 麒麟弓
		["club", 5, "sha", null, ["yingbian_kongchao", "yingbian_add"]], // 杀
		["diamond", 5, "sha", "fire", []], // 火杀
		["spade", 6, "qinggang", null, []], // 青釭剑
		["heart", 6, "tao", null, []], // 桃
		["club", 6, "lebu", null, []], // 乐不思蜀
		["diamond", 6, "shan", null, []], // 闪
		["spade", 7, "sha", null, []], // 杀
		["heart", 7, "dongzhuxianji", null, []], // 洞烛先机
		["club", 7, "sha", "thunder", []], // 雷杀
		["diamond", 7, "shan", null, ["yingbian_kongchao", "yingbian_draw"]], // 闪
		["spade", 8, "sha", "ice", []], // 冰杀
		["heart", 8, "tao", null, []], // 桃
		["club", 8, "sha", "thunder", []], // 雷杀
		["diamond", 8, "shan", null, ["yingbian_kongchao", "yingbian_draw"]], // 闪
		["spade", 9, "jiu", null, []], // 酒
		["heart", 9, "yuanjiao", null, []], // 远交近攻
		["club", 9, "jiu", null, []], // 酒
		["diamond", 9, "jiu", null, []], // 酒
		["spade", 10, "bingliang", null, []], // 兵粮寸断
		["heart", 10, "tao", null, []], // 桃
		["club", 10, "bingliang", null, []], // 兵粮寸断
		["diamond", 10, "shan", null, []], // 闪
		["spade", 11, "wuxie", null, ["yingbian_kongchao", "yingbian_draw"]], // 无懈可击
		["heart", 11, "shan", null, []], // 闪
		["club", 11, "sha", null, []], // 杀
		["diamond", 11, "sha", null, []], // 杀
		["spade", 12, "tiesuo", null, []], // 铁索连环
		["heart", 12, "tao", null, []], // 桃
		["club", 12, "tiesuo", null, []], // 铁索连环
		["diamond", 12, "sanjian", null, []], // 三尖两刃刀
		["spade", 13, "nanman", null, ["yingbian_fujia", "yingbian_remove"]], // 南蛮入侵
		["heart", 13, "shan", null, []], // 闪
		["club", 13, "wuxie", null, ["guo"]], // 无懈可击·国
		["diamond", 13, "gz_hj_feiyun_gaihai", null, []], // 飞云盖海
	],
	shibei: [
		["spade", 1, "xietianzi", null, ["lianheng"]], // 挟天子以令诸侯
		["heart", 1, "lianjunshengyan", null, []], // 联军盛宴
		["club", 1, "yuxi", null, []], // 玉玺
		["diamond", 1, "xietianzi", null, ["lianheng"]], // 挟天子以令诸侯
		["spade", 2, "gz_hj_jinxiu_zhengpao", null, []], // 锦绣征袍
		["heart", 2, "diaohulishan", null, []], // 调虎离山
		["club", 2, "gz_hj_xuehai_mowangzun", null, []], // 血海魔王樽
		["diamond", 2, "tao", null, []], // 桃
		["spade", 3, "huoshaolianying", null, ["lianheng"]], // 火烧连营
		["heart", 3, "gz_hj_peace_spell", null, []], // 太平要术
		["club", 3, "chiling", null, []], // 敕令
		["diamond", 3, "tao", null, ["lianheng"]], // 桃
		["spade", 4, "sha", null, ["yingbian_gujun", "yingbian_add"]], // 杀
		["heart", 4, "shan", null, []], // 闪
		["club", 4, "sha", null, ["yingbian_gujun", "yingbian_add"]], // 杀
		["diamond", 4, "huogong", null, ["yingbian_zhuzhan", "yingbian_add"]], // 火攻
		["spade", 5, "gz_hj_shenshou_sizhao", null, ["lianheng"]], // 神授思召
		["heart", 5, "shan", null, ["yingbian_kongchao", "yingbian_draw"]], // 闪
		["club", 5, "sha", "thunder", ["lianheng"]], // 雷杀
		["diamond", 5, "muniu", null, []], // 木牛流马
		["spade", 6, "jiu", null, ["lianheng"]], // 酒
		["heart", 6, "shan", null, ["yingbian_kongchao", "yingbian_draw"]], // 闪
		["club", 6, "sha", null, ["yingbian_kongchao", "yingbian_add"]], // 杀
		["diamond", 6, "shan", null, []], // 闪
		["spade", 7, "sha", "ice", []], // 冰杀
		["heart", 7, "shan", null, ["yingbian_gujun", "yingbian_gain"]], // 闪
		["club", 7, "sha", null, []], // 杀
		["diamond", 7, "shan", null, ["yingbian_gujun", "yingbian_gain"]], // 闪
		["spade", 8, "sha", "ice", []], // 冰杀
		["heart", 8, "tao", null, []], // 桃
		["club", 8, "sha", null, ["yingbian_canqu", "yingbian_add"]], // 杀
		["diamond", 8, "sha", "fire", ["yingbian_canqu", "yingbian_damage"]], // 火杀
		["spade", 9, "sha", "thunder", ["yingbian_gujun", "yingbian_ignore"]], // 雷杀
		["heart", 9, "tao", null, []], // 桃
		["club", 9, "jiu", null, []], // 酒
		["diamond", 9, "sha", "fire", []], // 火杀
		["spade", 10, "sha", "thunder", ["yingbian_gujun", "yingbian_ignore"]], // 雷杀
		["heart", 10, "sha", null, []], // 杀
		["club", 10, "lulitongxin", null, []], // 勠力同心
		["diamond", 10, "diaohulishan", null, ["lianheng"]], // 调虎离山
		["spade", 11, "sha", "thunder", ["lianheng"]], // 雷杀
		["heart", 11, "sha", null, ["yingbian_zhuzhan", "yingbian_add"]], // 杀
		["club", 11, "huoshaolianying", null, ["lianheng"]], // 火烧连营
		["diamond", 11, "wuxie", null, ["guo"]], // 无懈可击·国
		["spade", 12, "lulitongxin", null, []], // 勠力同心
		["heart", 12, "huoshaolianying", null, ["lianheng"]], // 火烧连营
		["club", 12, "jiedao", null, ["yingbian_fujia", "yingbian_hit"]], // 借刀杀人
		["diamond", 12, "fangtian", null, []], // 方天画戟
		["spade", 13, "wuxie", null, ["yingbian_gujun", "yingbian_draw"]], // 无懈可击
		["heart", 13, "huogong", null, ["yingbian_zhuzhan", "yingbian_add"]], // 火攻
		["club", 13, "wuxie", null, ["guo"]], // 无懈可击·国
		["diamond", 13, "shan", null, []], // 闪
	],
	ex: [
		["spade", 2, "gz_hj_zhoujun_lingbingyin", null, []], // 州郡领兵印
		["club", 2, "renwang", null, []], // 仁王盾
		["club", 4, "gz_hj_xuwang_zhimian", null, []], // 虚妄之冕
		["heart", 9, "gz_han_chixiao", null, []], // 赤霄剑
		["heart", 12, "sha", null, []], // 杀
		["diamond", 12, "wuxie", null, ["guo"]], // 无懈可击·国
	],
};

export const hanjinLordEquipment = {
	gz_hj_zouyu_fan: {"label": "驺虞幡", "replacementLabel": "护心镜","faction": "jin", "replacement": "huxinjing", "replacementTags": [], "partition": "standard1", "suit": "club", "number": 1}, // 驺虞幡
	gz_hj_dragon_phoenix: {"label": "飞龙夺凤", "replacementLabel": "雌雄双股剑","faction": "shu", "replacement": "cixiong", "replacementTags": [], "partition": "standard1", "suit": "spade", "number": 2}, // 飞龙夺凤
	gz_hj_sihai_liuqian: {"label": "四海流钱", "replacementLabel": "过河拆桥","faction": "han", "replacement": "guohe", "replacementTags": [], "partition": "standard1", "suit": "spade", "number": 4}, // 四海流钱
	gz_hj_luminous_pearl: {"label": "定澜夜明珠", "replacementLabel": "吴六剑","faction": "wu", "replacement": "wuliu", "replacementTags": [], "partition": "standard1", "suit": "diamond", "number": 6}, // 定澜夜明珠
	gz_hj_liulongcanjia: {"label": "六龙骖驾", "replacementLabel": "爪黄飞电","faction": "wei", "replacement": "zhuahuang", "replacementTags": [], "partition": "standard1", "suit": "heart", "number": 13}, // 六龙骖驾
	gz_hj_linxiao_yuyu: {"label": "临筱玉舆", "replacementLabel": "绝影","faction": "jin", "replacement": "jueying", "replacementTags": [], "partition": "standard2", "suit": "spade", "number": 5}, // 临筱玉舆
	gz_hj_feiyun_gaihai: {"label": "飞云盖海", "replacementLabel": "紫骍","faction": "wu", "replacement": "zixin", "replacementTags": [], "partition": "standard2", "suit": "diamond", "number": 13}, // 飞云盖海
	gz_hj_jinxiu_zhengpao: {"label": "锦绣征袍", "replacementLabel": "黑光铠","faction": "shu", "replacement": "heiguangkai", "replacementTags": [], "partition": "shibei", "suit": "spade", "number": 2}, // 锦绣征袍
	gz_hj_xuehai_mowangzun: {"label": "血海魔王樽", "replacementLabel": "天机图","faction": "qun", "replacement": "tianjitu", "replacementTags": [], "partition": "shibei", "suit": "club", "number": 2}, // 血海魔王樽
	gz_hj_peace_spell: {"label": "太平要术", "replacementLabel": "惊帆","faction": "qun", "replacement": "jingfanma", "replacementTags": ["lianheng"], "partition": "shibei", "suit": "heart", "number": 3}, // 太平要术
	gz_hj_shenshou_sizhao: {"label": "神授思召", "replacementLabel": "青龙偃月刀","faction": "qun", "replacement": "qinglong", "replacementTags": [], "partition": "shibei", "suit": "spade", "number": 5}, // 神授思召
	gz_hj_zhoujun_lingbingyin: {"label": "州郡领兵印", "replacementLabel": "太公阴符","faction": "wei", "replacement": "taigongyinfu", "replacementTags": [], "partition": "ex", "suit": "spade", "number": 2}, // 州郡领兵印
	gz_hj_xuwang_zhimian: {"label": "虚妄之冕", "replacementLabel": "移出牌堆","faction": "wild", "replacement": null, "replacementTags": [], "partition": "ex", "suit": "club", "number": 4}, // 虚妄之冕
	gz_han_chixiao: {"label": "赤霄剑", "replacementLabel": "移出牌堆","faction": "han", "replacement": null, "replacementTags": [], "partition": "ex", "suit": "heart", "number": 9}, // 赤霄剑
};

export const hanjinBasePile = Object.values(partitions).flat();

// Build fresh tuples before the engine shuffles or mutates lib.card.list.
export function buildHanjinPile(activeFactions, wild = false, settings = {}) {
	const active = new Set(activeFactions);
	return hanjinBasePile.flatMap(([suit, number, name, nature, tags]) => {
		const lord = hanjinLordEquipment[name];
		if (lord && (settings.hanjinLordDisabled?.[name] === true || !(lord.faction === "wild" ? wild === true : active.has(lord.faction)))) {
			if (!lord.replacement) return [];
			name = lord.replacement;
			nature = null;
			tags = lord.replacementTags;
		}
		if (settings.hanjinAdaptation === false) {
			if (name === "tongque") return [];
			tags = tags.filter(tag => !tag.startsWith("yingbian_"));
		}
		const card = [suit, number, name, nature, [...tags]];
		// The fixed HanJin pile is independent of the generic card-pack bans.
		card._replaced = true;
		return [card];
	});
}

// Independent HanJin Shibei mode uses the same fixed slots, without adaptation.
// Jin cannot enter this mode even if a stale configuration lists it.
export function buildHanjinShibeiPile(activeFactions, wild = false, settings = {}) {
	return buildHanjinPile(activeFactions.filter(faction => faction !== "jin"), wild, {...settings, hanjinAdaptation: false});
}

export function isHanjinDeck(mode) {
	return mode === "hanjin" || mode === "hanjin_shibei";
}

export function buildGuozhanHanjinDeck(mode, activeFactions, wild = false, settings = {}) {
	return mode === "hanjin_shibei" ? buildHanjinShibeiPile(activeFactions, wild, settings) : buildHanjinPile(activeFactions, wild, settings);
}
