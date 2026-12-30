const seat = (main, vice, identity, hand, hp = 3) => ({ main, vice, identity, hand, hp, maxHp: 4, shown: 1 });

const fixtures = [
	"胡奋 威惠",
	"成济&成倅 养刀",
	"孟观 积弩",
	"李秀 替军",
	"司马衷 纯质",
];

export const scenarios = fixtures.map((caption, index) => ({
	name: "矢弩发晋 AI " + caption,
	seed: 412 + index, hanjin: true, bots: "all",
	deck: ["sha:spade", "tao:heart", "shan:diamond"],
	players: [
		seat("gz_hanjin_jin_xiahouhui", "gz_hanjin_jin_yanghuiyu", "jin", ["sha:spade:13", "tao:heart:8", "shan:diamond:2"]),
		seat("gz_hanjin_jin_wangyuanji", "gz_hanjin_jin_zhanghua", "jin", ["shan:club:3", "tao:diamond:4"]),
		seat("gz_guanyu", "gz_zhangfei", "shu", ["sha:club:5", "tao:heart:6", "shan:spade:8", "jiu:club:9", "sha:diamond:10"]),
		seat("gz_caocao", "gz_xiahoudun", "wei", ["sha:diamond:3"]),
	],
	action: { type: "jinArsenalAI", player: 1, probeIndex: index },
	expectPlayer: 1, expect: { hp: 3 }, decisions: [],
}));

export async function probe(index) {
	const { game, lib, get, ui, _status } = await import("noname");
	const [self, ally, enemy, other] = game.players;
	function check(value, description) {
		if (!value) throw Error(fixtures[index] + "：" + description);
	}
	const ai = await import("/mode/guozhan/src/skill/character/jinArsenalAI.js");
	switch (index) {
		case 0:
			check(ai.rotation(self, self) > ai.rotation(self, enemy), "转征避免把副将交给敌方");
			break;
		case 1:
			check(lib.skill["gz_bq_chuming"].subSkill.use.ai.result.player(self, enemy) <= 0, "不给敌方送酒和杀");
			break;
		case 2:
			check(ai.storeCard(self.getCards("h", "tao")[0]) < 0, "保留救命桃");
			check(ai.storeCard(self.getCards("h", "sha")[0]) > 0, "可存入进攻牌");
			break;
		case 3:
			check(ai.distinctZones([enemy]) && !ai.distinctZones([enemy, ally]), "同数量无法补牌");
			break;
		case 4:
			check(ai.swapPayoff(self, []) <= 0, "没有合法伤害牌时不换将");
			check(ai.swapPayoff(ally, [["basic", "", "sha"]]) <= 0, "缺少伤害素材时不换将");
			break;
	}
}
