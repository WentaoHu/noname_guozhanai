import assert from "node:assert/strict";

// Keep lobby, seat binding, transport, card events and payment unmodified.
// Replace draft, opening hands and free play only in the host's test page.
export async function installPayment() {
	const { game, get, lib, _status } = await import("/noname.js");
	Object.assign(lib.configOL.guozhanPool.factions, { qun: false, han: false });
	const draw = game.gameDraw.bind(game);
	let actor, guest, source;
	game.chooseCharacterOL = () => {
		guest = game.players.find(p => p.ws);
		const bot = p => !p.ws && p !== game.me;
		actor = game.players.find(p => bot(p) && bot(p.next));
		source = actor.next;
		const rest = game.players.filter(p => ![actor, source, guest].includes(p));
		const pairs = [
			["zhaoyun", "pangtong", "shu"], ["zhangliao", "xuzhu", "wei"],
			["wangping", "shibing1shu", "shu"], ["sunjian", "lvmeng", "wu"],
			["zhouyu", "luxun", "wu"], ["sunquan", "daqiao", "wu"],
			["zhanghe", "yuejin", "wei"], ["caopi", "guojia", "wei"],
		];
		const assigned = new Set(pairs.flatMap(([a, b]) => ["gz_" + a, "gz_" + b]));
		_status.characterlist = get.guozhanPrepareChoicePool(get.guozhanEnabledCharacters()).filter(id => !assigned.has(id));
		_status.yeidentity = [];
		game.broadcastAll((ids, pairs) => {
			ids.forEach((id, i) => {
				const player = lib.playerOL[id];
				const [main, vice, identity] = pairs[i];
				player.init("gz_" + main, "gz_" + vice);
				player.identity = identity;
				player.setIdentity(identity);
				player.ai.shown = 1;
				player.hp = i === 2 ? 1 : 3;
				player.update();
			});
		}, [actor, source, guest, ...rest].map(p => p.playerid), pairs);
	};
	game.gameDraw = first => draw(first, 0, []);
	game.phaseLoop = () => {
		const next = game.createEvent("testCommander");
		next.setContent(async () => {
			_status.currentPhase = source;
			guest.awakenSkill("gz_hj_jianglue");
			actor.directgain([game.createCard2("sha", "club", 6)]);
			const duel = game.createCard2("juedou", "spade", 1);
			const strike = game.createCard2("sha", "spade", 7);
			source.directgain([duel, strike, game.createCard2("shan", "heart", 3)]);
			await source.useCard(duel, guest);
			await source.useCard(strike, actor);
			window.paymentDone = {
				used: actor.getHistory("useCard").map(e => e.card.name),
				removed: _status.characterlist.includes("gz_pangtong"),
				gained: actor.countCards("h", "shan"),
			};
		});
		return next;
	};
}

export async function verifyPayment(pages, reports) {
	try {
		await pages[0].waitForFunction(() => window.paymentDone);
	} finally {
		for (const [i, page] of pages.entries()) reports[i].state = await page.evaluate(() => window.readMatch());
	}
	const { used, removed, gained } = await pages[0].evaluate(() => window.paymentDone);
	assert.equal(removed, true);
	assert.equal(gained, 1);
	assert.ok(used.includes("wuxie") && used.includes("shan"), JSON.stringify(used));
	for (const [i, page] of pages.entries()) {
		await page.waitForFunction(() => match.game.players.some(p =>
			p.name1 === "gz_zhaoyun" && p.name2 === "gz_shibing_baima" && p.countCards("h") === 1));
		await page.evaluate(() => window.flushGuozhanDiagnostics());
		const report = reports[i];
		report.state = await page.evaluate(() => window.readMatch());
		const payer = report.state.seats.find(p => p.main === "gz_zhaoyun");
		const target = report.state.seats.find(p => p.main === "gz_wangping");
		assert.equal(payer.owner, "bot");
		assert.equal(payer.hp, 3);
		assert.equal(target.owner, "human");
		assert.equal(target.hp, 1);
		assert.equal(report.state.connected, true);
		assert.equal(report.exceptionCount, 0);
		assert.deepEqual(report.errors, []);
	}
	assert.equal(reports[1].state.online, true);
	assert.equal(reports[0].state.seats.find(p => p.main === "gz_wangping").id, reports[1].state.id);
	console.log("PASS AI-19B 主机印无懈保客机，白马龙胆后双端槽位和手牌数一致");
}
