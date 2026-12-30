const seats = [
	{ main: "gz_bc_guohuai", vice: "gz_hanjin_jin_jiachong", identity: "jin", shown: 1, hp: 3, maxHp: 4 },
	{ main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", shown: 1, hp: 4, maxHp: 4,
		hand: ["shan:heart", "sha:diamond", "sha:spade"] },
];

export const scenarios = ["一次用牌只排除实际受伤目标", "同色两张一起弃置", "异色展示后保留", "仅展示一张也同色"].map((title, probeIndex) => ({
	name: "不臣下 郭槐遗毒 " + title,
	seed: 1030 + probeIndex, hanjin: true, bots: "all", players: seats,
	deck: ["tao:heart", "shan:club", "sha:spade"],
	action: { type: "jinYidu", player: 1, probeIndex },
	expectPlayer: 1, expect: { hp: 3 }, decisions: [],
}));

export async function verify(index) {
	const { game, lib } = await import("noname");
	const [source, target] = game.players;
	const skill = lib.skill.gz_bc_yidu;
	const use = { name: "useCard", player: source, card: { name: "sha", isCard: true }, targets: [target] };
	if (!skill || skill.inherit || skill.sourceSkill) throw Error("本版技能必须独立定义");
	if (index === 0) {
		if (skill.filter({ ...use, card: { name: "tao" } })) throw Error("非伤害牌不可发动");
		const damage = target.getHistory("damage");
		damage.push({ card: use.card, getParent: () => ({ ...use }) });
		try {
			if (!skill.filter(use)) throw Error("同牌不同事件不可串用");
			damage.at(-1).getParent = () => use;
			if (skill.filter(use)) throw Error("此牌已对目标造成伤害");
		} finally {
			damage.pop();
		}
		return;
	}
	const hand = target.getCards("h");
	const shown = index === 3 ? hand.slice(0, 1) : [hand[0], hand[index]];
	const choose = source.choosePlayerCard;
	// 固定暗牌位置，展示、失牌与弃置均走实际游戏事件。
	source.choosePlayerCard = () => {
		const selection = { set: () => selection, forResult: async () => ({ cards: shown }) };
		return selection;
	};
	try {
		await skill.content({ targets: [target] }, use, source);
		const remaining = target.getCards("h");
		if (remaining.length !== [0, 1, 3, 2][index]) throw Error("遗毒弃牌数 " + remaining.length);
		if (!remaining.includes(hand[2]) && index !== 2) throw Error("弃置了未展示的手牌");
	} finally {
		source.choosePlayerCard = choose;
	}
}
