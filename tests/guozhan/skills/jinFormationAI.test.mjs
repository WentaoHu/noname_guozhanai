const seat = (main, vice, identity, hand, hp = 3) => ({ main, vice, identity, hand, hp, maxHp: 4, shown: 1 });

const fixtures = [
	"杜预 三陈",
	"马隆 锋械",
	"牵弘 烈戎",
	"王浑 总戎",
	"荀勖 应政",
	"陈骞 忽辱",
	"卫瓘 乘隙",
	"贾南风 伤败",
	"胡烈 弭乱",
];

export const scenarios = fixtures.map((caption, index) => ({
	name: "阵势变权晋 AI " + caption,
	seed: 411 + index, hanjin: true, bots: "all",
	deck: ["sha:spade", "tao:heart", "shan:diamond"],
	players: [
		seat("gz_hanjin_jin_xiahouhui", "gz_hanjin_jin_yanghuiyu", "jin", ["sha:spade:13", "tao:heart:8", "shan:diamond:2"]),
		seat("gz_hanjin_jin_wangyuanji", "gz_hanjin_jin_zhanghua", "jin", ["shan:club:3", "tao:diamond:4"]),
		seat("gz_guanyu", "gz_zhangfei", "shu", ["sha:club:5", "tao:heart:6", "shan:spade:8", "jiu:club:9", "sha:diamond:10"]),
		seat("gz_caocao", "gz_xiahoudun", "wei", ["sha:diamond:3"]),
	],
	action: { type: "jinFormationAI", player: 1, probeIndex: index },
	expectPlayer: 1, expect: { hp: 2 }, decisions: [],
}));

export async function probe(index) {
	const { game, lib, get, ui, _status } = await import("noname");
	const [self, ally, enemy, other] = game.players;
	self.hp = 2;
	function check(value, description) {
		if (!value) throw Error(fixtures[index] + "：" + description);
	}
	const rating = id => lib.skill[id].ai.result;
	const helper = await import("/mode/guozhan/src/skill/character/hanjinFormationAI.js");
	switch (index) {
		case 0:
			check(rating("gz_hj_sanchen").target(self, ally) > 0 && rating("gz_hj_sanchen").target(self, enemy) < 0, "三陈优先友方");
			check(lib.skill["gz_hj_pozhu"].check(self.getCards("h", "tao")[0]) < 0, "破竹不弃桃");
			break;
		case 1:
			check(rating("gz_hj_fengxie").target(self, ally) < 0, "不强拆队友装备");
			break;
		case 2:
			self.hp = 1;
			check(rating("gz_hj_lierong").player(self) <= 0, "一点体力不支付致死代价");
			self.hp = 2;
			check(lib.skill["gz_hj_qinbian"].subSkill.backup.check(self.getCards("h", "tao")[0]) < 0, "勤边保桃");
			break;
		case 3:
			check(rating("gz_hj_chuanzheng").player(self) <= 0, "不能移除有用副将换空收益");
			break;
		case 4:
			check(rating("gz_hj_bolv").target(self, enemy) <= 0 && rating("gz_hj_bolv").target(self, self) > 0, "不为对手调整应变");
			break;
		case 5:
			check(lib.skill["gz_hj_huru"].check({ source: enemy, player: ally }, self), "减免友伤");
			check(!lib.skill["gz_hj_huru"].check({ source: self, player: enemy }, self), "自己打敌人不减伤");
			check(helper.showOrHurt(other) === 0, "少牌时选择展示");
			break;
		case 6:
			check(lib.skill["gz_hj_zhuizhu"].check({ player: ally }, self), "友军致命伤触发追诛评估");
			break;
		case 7:
			check(lib.skill["gz_hj_shangbai"].check({ player: enemy }, self), "移除敌方资源");
			check(!lib.skill["gz_hj_shangbai"].check({ player: ally }, self), "保护友方装备");
			check(!lib.skill["gz_hj_feilu"].check({ player: { hp: -1 } }, self), "一点恢复无法脱离濒死");
			break;
		case 8:
			check(helper.groupPlan(self).score === 0, "空历史不能指定未覆盖势力");
			check(helper.extraTarget({ name: "sha" }, self, enemy) > helper.extraTarget({ name: "sha" }, self, ally), "弭乱避友");
	}
}
