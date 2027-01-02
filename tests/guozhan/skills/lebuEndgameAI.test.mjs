// PLAY-002：合成开发题。同手牌数只换吕布和玩家的座次，暗手牌只用于搭局。
const wei = {
	main: "gz_zhangliao", vice: "gz_xuzhu", identity: "wei", shown: 1, hp: 2,
	hand: ["lebu:club:6"],
};
const rush = {
	main: "gz_lvbu", vice: "gz_yanwen", identity: "qun", shown: 1, hp: 4,
	equip: ["zhuge:diamond:1"],
	hand: ["sha:spade:7", "sha:club:2", "sha:spade:8", "shan:diamond:3", "tao:heart:4"],
};
const support = {
	main: "gz_re_yuanshao", vice: "gz_pangde", identity: "qun", shown: 1, hp: 3,
	hand: ["sha:spade:9", "shan:diamond:6"],
};
const human = {
	main: "gz_zhangfei", vice: "gz_guanyu", identity: "shu", shown: 1, hp: 1,
	hand: ["sha:club:3", "shan:diamond:7", "sha:spade:10"],
};

const stocked = { ...human, hand: [...human.hand, "sha:club:4", "shan:diamond:10"] };

function endgame(label, next, last) {
	return {
		name: "PLAY-002 四人残局 乐不思蜀 " + label,
		players: [wei, next, support, last],
		seed: 20270102, bots: "all", decisions: [], commanders: false, plannerClock: "frozen",
		deck: ["shan:diamond:8", "sha:spade:11", "tao:heart:7", "shan:diamond:9"],
		action: { type: "lebuEndgame", player: 1 },
		expect: { phases: ["phaseUse"] },
	};
}

// 只比较同版本、同随机流下的决策，历史选人见 PLAY-002。
const opening = endgame("三牌玩家 群雄先动", rush, human);
// 只在搭局时交换两席手牌的前两张，公开张数和座次由母局继承。
const swapped = structuredClone(opening);
swapped.name += " 暗牌互换";
const [, second, , fourth] = swapped.players;
for (const i of [0, 1]) {
	[second.hand[i], fourth.hand[i]] = [fourth.hand[i], second.hand[i]];
}

export const scenarios = [
	opening,
	endgame("三牌玩家 玩家先动", human, rush),
	endgame("五牌玩家 群雄先动", rush, stocked),
	endgame("五牌玩家 玩家先动", stocked, rush),
	endgame("一血一牌玩家紧接魏国行动", { ...human, hand: ["shan:diamond:7"] }, rush),
	{ ...swapped, sameUseAs: opening },
];

export async function verifyEndgame(actor) {
	const { game } = await import("noname");
	const hand = actor.getCards("h");
	const [lebu] = hand;
	if (hand.length !== 1 || lebu?.name !== "lebu") throw Error("魏方缺少乐不思蜀");
	const seats = game.players.slice();
	if (seats.some(p => p.isUnseen(2))) throw Error("此组四席主副将都应明置");
	const opponents = seats.filter(player => player !== actor);
	if (opponents.length !== 3 || seats.some(player => player.countCards("j"))) throw Error("四席且判定区应全空");
	for (const target of opponents) {
		if (target.getSeatNum() !== 3 && !target.inRange(actor)) throw Error("吕布和玩家都应能攻击魏方");
		if (!actor.canUse(lebu, target)) throw Error("乐不思蜀不能指定座位 " + target.getSeatNum());
		if (target.getKnownCards(actor).length) throw Error("对手手牌应全部未知");
	}
	// 只校验公开条件。由真实出牌阶段决定用牌、选目标或保留。
	await actor.phaseUse();

	const history = actor.getHistory("useCard");
	const remaining = actor.getCards("h");
	if (history.length > 1) throw Error("魏方只有一张乐，出现重复用牌");
	const [use] = history;
	const target = use?.targets?.[0];
	if (use) {
		const paid = use.cards?.length === 1 && use.cards[0] === lebu && remaining.length === 0;
		const legal = use.targets?.length === 1 && opponents.includes(target);
		if (use.card.name !== "lebu" || !paid || !legal) {
			throw Error("乐应以原手牌支付一次，并指定一名合法对手");
		}
	} else if (remaining.length !== 1 || remaining[0] !== lebu) {
		throw Error("未使用时原乐应留在魏方手中");
	}
	for (const player of seats) {
		const judges = player.getCards("j");
		const correct = player === target ? judges.length === 1 && judges[0] === lebu : judges.length === 0;
		if (!correct) {
			throw Error("乐的用牌记录和实际判定区不一致，座位 " + player.getSeatNum());
		}
	}
}
