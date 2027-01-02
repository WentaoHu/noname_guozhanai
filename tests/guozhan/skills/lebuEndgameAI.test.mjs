// PLAY-002：合成开发题。组内仅换吕布和玩家座次，暗手牌只用于搭局。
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

function endgame(label, next, last, target) {
	return {
		name: "PLAY-002 四人残局 乐不思蜀 " + label,
		players: [wei, next, support, last],
		seed: 20270102, bots: "all", decisions: [], commanders: false, plannerClock: "frozen",
		deck: ["shan:diamond:8", "sha:spade:11", "tao:heart:7", "shan:diamond:9"],
		action: { type: "lebuEndgame", player: 1 },
		expect: { useTargets: [["lebu", target]], handNames: [] },
		expectSeats: Object.fromEntries([2, 3, 4].map(seat => [seat, { judge: seat === target ? ["lebu:club"] : [] }])),
	};
}

// 锁定实测动作，策略分歧见 PLAY-002。两行一组，只换二、四号位。
export const scenarios = [
	endgame("三牌玩家 群雄先动", rush, human, 2),
	endgame("三牌玩家 玩家先动仍乐吕布", human, rush, 4),
	endgame("五牌玩家 群雄先动", rush, stocked, 2),
	endgame("五牌玩家 玩家先动改乐玩家", stocked, rush, 2),
	// 保留三牌玩家先动的座次，只留下原有的闪。
	endgame("一血一牌玩家紧接魏国行动", { ...human, hand: ["shan:diamond:7"] }, rush, 4),
	// 同首局的公开条件，吕布的两张杀与玩家的杀、闪互换。
	endgame("三牌玩家 群雄先动 暗牌互换",
		{ ...rush, hand: ["shan:diamond:7", "sha:club:3", "sha:spade:8", "shan:diamond:3", "tao:heart:4"] },
		{ ...human, hand: ["sha:spade:7", "sha:club:2", "sha:spade:10"] }, 2),
];

export async function verifyEndgame(actor) {
	const { game } = await import("noname");
	const [lebu] = actor.getCards("h");
	if (lebu?.name !== "lebu") throw Error("魏方缺少乐不思蜀");
	for (const target of game.players.slice(1)) {
		if (target.getSeatNum() !== 3 && !target.inRange(actor)) throw Error("吕布和玩家都应能攻击魏方");
		if (!actor.canUse(lebu, target)) throw Error("乐不思蜀不能指定座位 " + target.getSeatNum());
		if (target.getKnownCards(actor).length) throw Error("对手手牌应全部未知");
	}
	// 只校验公开条件。由真实出牌阶段决定用牌、选目标或保留。
	await actor.phaseUse();
}
