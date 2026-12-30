const modes = ["normal", "hanjin_shibei", "hanjin"];
export const scenarios = modes.map(mode => ({
	name: "AI-09 已知闪、未响应和补牌 " + mode,
	players: [
		{ main: "gz_zhangfei", vice: "gz_liubei", identity: "shu", shown: 1, hand: ["sha:club:3", "sha:club:4", "sha:spade:7"] },
		{ main: "gz_zhangliao", vice: "gz_xuzhu", identity: "wei", shown: 1, hand: ["shan:diamond:2", "sha:spade:8"] },
	],
	seed: 521, inpile: true, commanders: false, bots: "all", decisions: [], hanjin: mode === "hanjin", shibei: mode === "hanjin_shibei",
	deck: ["tao:heart:4", "shan:diamond:3", "sha:club:5", "sha:club:8", "shan:heart:8"],
	action: { type: "responseProbe", card: mode, player: 1 },
	expect: { main: "gz_zhangfei" },
}));

export async function probe(mode) {
	const { game, get, lib } = await import("noname");
	const { responseView } = await import("/mode/guozhan/src/ai/knowledge/index.js");
	const [a, b] = game.players;
	const check = (ok, detail) => { if (!ok) throw Error(mode + " " + JSON.stringify(detail)); };
	get.guozhanResponseError = error => { throw error; };
	const query = window => responseView(a).estimate(b, "shan", window);
	const before = query();
	check(before.evidence.n === lib.card.list.filter(c => lib.card[c[2]]).length - 3, before);
	check(before.pHeld > 0 && before.pHeld < 1 && b.mayHaveShan(a, "use", true, "odds") === before.pPlay, before);
	const known = b.getCards("h", "shan");
	await b.showCards(known);
	const blocked = query({ blocked: true });
	check(blocked.pHeld === 1 && blocked.pLegal === 0 && query().pLegal === 1, blocked);
	const log = [];
	for (const [index, card] of a.getCards("h").entries()) {
		check(a.canUse(card, b), "illegal attack");
		const prediction = query();
		const hp = b.hp;
		await a.useCard(card, b);
		const played = b.hp === hp;
		log.push({ prediction, played });
		check(played === (index === 0), log);
		check(query().evidence.misses === index, [log, query()]);
	}
	await b.draw(2);
	check(!query().evidence.misses && query().evidence.h === 3, query());
	// A concealed loss makes the previously shown card untrackable even
	// when the actual card removed was another one.
	const revealed = b.getCards("h", "shan");
	await b.showCards(revealed);
	check(query().pHeld === 1, query());
	const hidden = b.getCards("h", "sha")[0];
	await a.gain(hidden, b, "giveAuto");
	check(!b.getKnownCards(a).length && query().pHeld < 1, query());
	check(responseView(b).estimate(a, "sha").pHeld === 1, "giver lost knowledge");
	const elapsed = [];
	for (let i = 0; i < 220; i++) {
		const begin = performance.now();
		query();
		if (i >= 20) elapsed.push(performance.now() - begin);
	}
	elapsed.sort((a,b) => a-b);
	window.trace.unshift({ event: "responseCalibration", data: JSON.stringify({ mode, log, ms: [elapsed[99],elapsed[189],elapsed.at(-1)] }) });
}
