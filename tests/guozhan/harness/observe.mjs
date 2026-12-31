// Browser-side, opt-in. No extra AI callbacks or random draws. Never pass
// labels back to a policy. Record the public forecast before reading the label.
export function predictShan({ known, hand }) {
	return known.includes("shan") ? 1 : 1 - (6 / 7) ** (hand - known.length);
}

export async function observeMatch({ game, lib, get, pool, enabled, _status }) {
	const { response } = await import("/mode/guozhan/src/ai/knowledge/index.js");
	const reveals = [], identities = [], responses = [];
	const seen = new WeakSet(), pending = new Map();
	let index = 0;
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event, previous]) => {
		if (previous?.parent === event && pending.has(previous)) {
			const row = pending.get(previous);
			pending.delete(previous);
			if (row.controls) row.choice = previous.result?.control;
			else row.played = previous.result?.bool;
		}
		if (!event || seen.has(event)) return;
		seen.add(event);
		index++;
		const player = event.player;
		if (!player?.name1 || !player.name2) return;
		const seat = player.getSeatNum();
		if (event.name === "chooseControl" && event.controls?.includes("bumingzhi")) {
			const hidden = [player.isUnseen(0), player.isUnseen(1)];
			const legal = ["bumingzhi"];
			if (hidden[0]) legal.push("明置" + get.translation(player.name1));
			if (hidden[1]) legal.push("明置" + get.translation(player.name2));
			if (hidden.every(Boolean)) legal.push("tongshimingzhi");
			const row = { index, seat, legal, controls: [...event.controls] };
			reveals.push(row);
			pending.set(event, row);
		}
		if (event.name === "useCardToTarget" && event.target && event.target !== player && event.target.isUnseen()) {
			const { group, probabilities, known } = get.guozhanBelief(player, event.target);
			identities.push({ index, seat, target: event.target.getSeatNum(), group, probabilities, known,
				actual: event.target.getGuozhanGroup() });
		}
		if (event.name === "chooseToUse" && event.respondTo?.[1]?.name === "sha" && event.shanRequired) {
			const viewer = event.respondTo[0];
			if (!viewer || viewer === player) return;
			const visible = { known: player.getKnownCards(viewer).map(c => c.name), hand: player.countCards("h") };
			const forecast = predictShan(visible);
			const prediction = response(viewer, player, "shan", { type: "use" });
			const model = prediction && !prediction.unknown
				? { pHeld: prediction.pHeld, pPlay: prediction.pPlay, evidence: prediction.evidence }
				: null;
			const held = player.getCards("h").some(c => c.name === "shan");
			const row = { index, seat, viewer: viewer.getSeatNum(), visible, forecast, model, held };
			responses.push(row);
			pending.set(event, row);
		}
	});
	return () => ({
		packs: enabled, pool: [...pool].sort(), mode: _status.mode,
		jin: lib.config.guozhan_pool.factions.jin, adaptation: lib.config.guozhan_pool.hanjinAdaptation,
		reveals, responses, identities, pending: pending.size, events: index,
	});
}
