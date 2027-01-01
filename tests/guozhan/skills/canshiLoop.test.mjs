const sun = { main: "gz_bq_sunhao", vice: "gz_dingfeng", identity: "wu", shown: 1, hp: 3 };
const huang = { main: "gz_bc_huanghao", vice: "gz_jiangwei", identity: "shu", shown: 1, hp: 3 };
const equipments = ["wutiesuolian:spade:13", "gz_hj_zhoujun_lingbingyin:spade:2"];

export const scenarios = [
	["other", "空手黄皓两次往返后正常摸牌"],
	["self", "孙皓两次往返后正常摸牌"],
	["progress", "扣体力打断往返计数，仍可替换摸牌"],
	["player", "两次往返后玩家仍可接受替换"],
].map(([card, name]) => ({
	name: "残蚀残局 " + name,
	players: card === "self" ? [sun, { ...huang, equip: equipments }] : [huang, { ...sun, equip: equipments }],
	bots: "all", hanjin: true, inpile: true, seed: 17,
	deck: ["sha:heart:8", "shan:diamond:10", "tao:heart:3", "sha:club:7", "shan:heart:2"],
	action: { type: "canshiLoop", player: 1, card }, decisions: [],
	expect: { hp: 3 },
}));

export async function verify(mode) {
	const { game, lib, _status } = await import("noname");
	const { scriptDecision } = await import("../harness/decisions.mjs");
	const [first, second] = game.players;
	const cards = second.getCards("e");
	const sameEquip = actor => actor.countCards("h") === 0 && cards.every(card => actor.getCards("e").includes(card));
	async function turn(actor, roundStart, phases) {
		const old = _status.isRoundFilter;
		_status.isRoundFilter = () => roundStart;
		try {
			await actor.phase().set("phaseList", phases);
		} finally {
			_status.isRoundFilter = old;
		}
	}
	// 只保留残局的摸牌、出牌窗口。前四次由真实技能选择、转移并重新装备。
	for (let round = 0; round < 2; round++) {
		await turn(first, true, ["phaseDraw", "phaseUse"]);
		if (!sameEquip(first)) throw Error("首次取装未正常结算，第 " + (round + 1) + " 次往返");
		await turn(second, false, ["phaseDraw", "phaseUse"]);
		if (!sameEquip(second)) throw Error("取回原装备未正常结算，第 " + (round + 1) + " 次往返");
	}
	if (mode === "progress") await second.loseHp();
	if (mode === "player") {
		_status.auto = false;
		const choices = [{ player: 1, skill: "gz_bq_canshi", type: "chooseBool", result: true }];
		lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
			if (choices.length && event?.name === "chooseBool" && event.player === first) {
				if (!event.isMine()) throw Error("玩家选择未走本地输入");
				scriptDecision(event, 1, choices, []);
			}
		});
		await turn(first, true, ["phaseDraw"]);
		if (choices.length) throw Error("玩家未收到可接受的残蚀询问");
	} else await turn(first, true, ["phaseDraw"]);

	const hand = first.getCards("h");
	if (["progress", "player"].includes(mode)) {
		if (hand.length !== 2 || cards.some(card => !hand.includes(card))) throw Error("应获得对方两件装备");
	} else if (!sameEquip(second) || hand.map(card => card.name).join() !== "sha,shan") {
		throw Error("两次往返后应从牌堆摸两张，原装备仍在对方区域");
	}
}
