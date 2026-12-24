import { game, lib, _status } from "noname";

// 单阶段用于隔离技能。需要回合开始、历史重置和回合结束时用 turn。
export async function execute({ type, player: seat, turn = seat, phases, target, amount = 1 }) {
	const actor = game.players[seat - 1];
	const current = game.players[turn - 1];
	if (!actor || !current) throw Error("无效座位");
	_status.currentPhase = current;
	if (lib.phaseName.includes(type)) {
		await actor[type]();
	} else if (type === "turn") {
		if (current !== actor || phases?.some(name => !lib.phaseName.includes(name))) throw Error("非法回合设置");
		const turnEvent = actor.phase();
		if (phases) turnEvent.phaseList = phases.slice();
		await turnEvent;
	} else if (type === "discardEquip") {
		await actor.discard(actor.getCards("e"));
	} else if (type === "damage") {
		await game.players[target - 1].damage(actor, amount);
	} else {
		throw Error("未知操作 " + type);
	}
}
