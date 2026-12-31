// Use the native replay format for the visual timeline of a complete local host log.
export function importMatchReplay(text) {
	const lines = text.trimStart().split(/\r?\n/);
	const header = JSON.parse(lines[0]);
	if (header.type !== "match" || header.schema !== 1 || header.mode !== "guozhan") throw Error("无法识别的专用主机日志");
	const time = Date.parse(header.time);
	if (!Number.isFinite(time)) throw Error("日志缺少开局时间");

	const video = [];
	let opening;
	for (let index = 1; index < lines.length; index++) {
		if (!lines[index]) continue;
		let row;
		try {
			row = JSON.parse(lines[index]);
		} catch (error) {
			// A hard stop can leave only the final record incomplete.
			if (index === lines.length - 1) break;
			throw error;
		}
		if (row.type === "replay" && typeof row.entry?.type === "string") video.push(row.entry);
		if (row.type === "opening" && Array.isArray(row.players)) {
			opening = row.players;
			for (const state of opening) {
				const player = String(state.seat - 1);
				const hand = state.hand.map(card => [card.suit, card.number, card.name, card.nature, card.id]);
				if (hand.length) video.push({ type: "directgain", player, content: hand, delay: 0 });
				video.push({ type: "update", player, content: [hand.length, state.hp, state.maxHp, state.hujia], delay: 0 });
			}
		}
		if (opening && row.type === "hand-change" && row.gained?.length) {
			// Some gain handlers record only the local seat in the native video.
			// Card IDs let the original playback handler ignore cards already in hand.
			const cards = row.gained.filter(card => card.id).map(card => [card.suit, card.number, card.name, card.nature, card.id]);
			if (cards.length) video.push({ type: "directgain", player: String(row.seat - 1), content: cards, delay: 0 });
		}
	}
	if (!opening?.length || !video.some(entry => entry.type === "init")) throw Error("请选择主机上包含开局录像的日志");
	return {
		name: ["专用主机录像", "国战"], mode: header.mode, time, video,
		name1: opening[0].main, name2: opening[0].deputy,
	};
}
