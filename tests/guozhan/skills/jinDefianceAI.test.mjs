const seat = (main, vice, identity, hand, hp = 3) => ({ main, vice, identity, hand, hp, maxHp: 4, shown: 1 });

const fixtures = [
	"刘渊 跃渊",
	"王基 奇制",
	"谯周 汇命",
	"吾彦 屏江",
	"向秀 空吟",
	"傅嘏 还朝",
	"刘氏 躬亲",
	"鲁芝 卫境",
	"罗宪 孑守",
	"周处 除害",
	"阮籍 行慎",
	"杨骏 截诏",
	"呼延氏 和附",
	"司马孚 彰定",
	"霍弋 忠绝",
	"陶璜 赂遗",
	"刘伶 悠悠",
	"杨艳&杨芷 福极",
	"郭槐 哲妇",
];

export const scenarios = fixtures.map((caption, index) => ({
	name: "不臣晋 AI " + caption,
	seed: 413 + index, hanjin: true, bots: "all",
	deck: ["sha:spade", "tao:heart", "shan:diamond"],
	players: [
		seat("gz_hanjin_jin_xiahouhui", "gz_hanjin_jin_yanghuiyu", "jin", ["sha:spade:13", "tao:heart:8", "shan:diamond:2"]),
		seat("gz_hanjin_jin_wangyuanji", "gz_hanjin_jin_zhanghua", "jin", ["shan:club:3", "tao:diamond:4"]),
		seat("gz_guanyu", "gz_zhangfei", "shu", ["sha:club:5", "tao:heart:6", "shan:spade:8", "jiu:club:9", "sha:diamond:10"]),
		seat("gz_caocao", "gz_xiahoudun", "wei", ["sha:diamond:3"]),
	],
	action: { type: "jinDefianceAI", player: 1, probeIndex: index },
	expectPlayer: 1, expect: { hp: 3 }, decisions: [],
}));

export async function probe(index) {
	const { game, lib, get, ui, _status } = await import("noname");
	const [self, ally, enemy, other] = game.players;
	function check(value, description) {
		if (!value) throw Error(fixtures[index] + "：" + description);
	}
	const ai = await import("/mode/guozhan/src/skill/character/jinDefianceAI.js");
	const accepts = id => lib.skill[id].check;
	switch (index) {
		case 0:
			check(ai.hostile(self, enemy) > ai.hostile(self, ally), "移出敌方优先");
			break;
		case 1:
			check(accepts("gz_bc_jinqu")({}, self), "准备阶段手牌不多可以进趋");
			break;
		case 2:
			check(!ai.saveFaction(self, enemy), "无伤时不为敌方交牌");
			self.hp = 1;
			check(ai.saveFaction(self, null), "无凶手时救残血队友");
			self.hp = 3;
			break;
		case 3:
			check(Number.isFinite(lib.skill["gz_bc_huilan"].ai.result.target(self, ally)), "回澜通过引擎的双参数接口计算");
			check(ai.prevent(self, ally, ally.hp) > ai.prevent(self, ally, 1) && !ai.prevent(self, enemy, 2), "致死伤害优先");
			break;
		case 4:
			check(accepts("gz_bc_youhua")(self.getCards("h", "tao")[0]) < 0, "不为单次回复轻弃桃");
			break;
		case 5:
			check(lib.skill["gz_bc_daxian"].forced && get.attitude(self, ally) > get.attitude(self, enemy), "达显锁定，额外回合敌友区分");
			break;
		case 6:
			check(accepts("gz_bc_gongqin")({ player: ally }, self) && !accepts("gz_bc_gongqin")({ player: enemy }, self), "只救同伴");
			break;
		case 7:
			check(accepts("gz_bc_qingzhong")({}, other) && !accepts("gz_bc_qingzhong")({}, enemy), "一张手牌可补给，空手敌方在场时避免倒送五张手牌");
			break;
		case 8:
			self.hp = 1;
			check(!accepts("gz_bc_jieshou")({ player: enemy }, self), "一血不为拆手牌冒险");
			self.hp = 3;
			break;
		case 9:
			check(ai.clearTarget(null, self, ally) === 0 && ai.pickMaterial(self.getCards("h", "tao")[0]) < 0, "不决斗队友且保留桃");
			break;
		case 10:
			check(accepts("gz_bc_xingshen")({ name: "gz_bc_xingshen" }, self), "首次可滤牌");
			break;
		case 11:
			check(ai.pickMaterial(self.getCards("h", "tao")[0]) < 0, "助战材料保桃");
			break;
		case 12:
			check(lib.skill["gz_bc_hefu"].forced && ai.hostile(self, enemy) > 0, "雍仪选敌");
			break;
		case 13:
			check(ai.pickMaterial(self.getCards("h", "tao")[0]) < 0, "不以救命牌换濒死大势力的暗牌");
			break;
		case 14:
			check(typeof lib.skill["gz_bc_siju"].chooseButton.check === "function", "按锦囊实际收益选择");
			break;
		case 15:
			check(lib.skill["gz_bc_luyi"].ai.result.target(self, self) > lib.skill["gz_bc_luyi"].ai.result.target(self, enemy), "展示者优先参与");
			break;
		case 16:
			self.hp = 0;
			check(!accepts("gz_bc_huhu")({}, self), "自己有桃先救");
			self.hp = -1;
			check(accepts("gz_bc_huhu")({}, self), "一桃不足时允许忽忽");
			self.hp = 3;
			break;
		case 17:
			check(ai.keepHand(self), "保有充足手牌上限");
			break;
		case 18:
			check(ai.retaliate(self, ally) === 0 && ai.retaliate(self, enemy) > 0, "哲妇不误伤友方");
	}
}
