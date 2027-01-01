// Shared browser bootstrap. Playwright serializes this function into a fresh page.
export async function setupMatch({ fast, observe, selected, deck, adaptation, experiment }) {
	const { lib, game, ui, get, ai, _status } = await import("/noname.js");
	const recent = [];
	const reveals = [];
	get.guozhanRecordReveal = (player, result, context, ms) => {
		reveals.push({ seat: player.getSeatNum(), round: game.roundNumber, phase: !!context.phase,
			skill: context.skill, ms, ...result });
	};
	window.readReveals = () => reveals;
	let events = 0;
	window.guozhanDiagnosticState = () => ({ game, status: _status, recent, events });
	const mode = (await import("/mode/guozhan/index.js")).default;
	const packs = mode.characterSort.mode_guozhan;
	const enabled = [...new Set(selected ?? ["guozhan_bingqing_shi", "guozhan_bingqing_nu", "guozhan_bingqing_fa", "guozhan_buchen_shang"])];
	// 标准包共用开关。托管仅在显式指定晋标准时额外纳入晋势力。
	if (enabled.includes("guozhan_default") || enabled.includes("guozhan_han") || enabled.includes("guozhan_hanjin_jin")) {
		for (const pack of ["guozhan_default", "guozhan_han"]) if (!enabled.includes(pack)) enabled.push(pack);
	}
	if (enabled.some(key => !packs[key]?.length)) throw Error("Invalid character pack");
	const { canEnableJin, guozhanPackEnabled, guozhanCharacterEnabled } = await import("/mode/guozhan/src/pool.js");
	if (enabled.includes("guozhan_hanjin_jin") && !canEnableJin({ hanjinAdaptation: adaptation }, deck)) {
		throw Error("晋标准须使用汉晋应变牌堆并开启应变");
	}
	lib.config.guozhan_pool = {
		packs: Object.fromEntries(Object.keys(packs).map(key => [key, enabled.includes(key)])),
		factions: { jin: enabled.includes("guozhan_hanjin_jin") },
		showUnmaintained: false,
	};
	lib.config.mode_config.guozhan.player_number = 8;
	lib.config.mode_config.guozhan.guozhan_mode = deck;
	lib.config.guozhan_pool.hanjinAdaptation = adaptation;
	const closed = enabled.filter(key => !guozhanPackEnabled(lib.config.guozhan_pool, key));
	if (closed.length) throw Error("该分包不能用于托管选将：" + closed.join("、"));
	const pool = new Set(enabled.flatMap(pack => packs[pack].filter(id =>
		guozhanCharacterEnabled(lib.config.guozhan_pool, id, mode.characterPack.mode_guozhan[id], pack, deck)
	)));
	if (!selected && pool.size !== 40) throw Error("请核对矢弩发与不臣上将池");
	delete lib.config.continue_name;
	lib.config.version = lib.version;
	lib.config.game_speed = "vvfast";
	if (experiment?.policies?.A?.disabled) {
		const { DEFAULT_MS, NODE_LIMIT } = await import("/mode/guozhan/src/ai/planner/search.js");
		if (!globalThis.__guozhanInstant || DEFAULT_MS !== 100 || NODE_LIMIT !== 768 || get.guozhanPlannerBudgetMs === 20) {
			throw Error("Unexpected B2 pace or planner budget");
		}
		lib.config.ai_play_delay = "instant";
	}
	lib.config.ignore_error = false;
	lib.config.auto_confirm = true;

	if (fast || experiment?.paired) {
		// Keep event scheduling and calculation intact. Skip presentation delays.
		lib.config.animation = lib.config.background_audio = lib.config.background_speak = lib.config.sync_speed = false;
		lib.config.duration = 0;
		const delay = game.delay;
		game.delay = () => delay.call(game, 0, 0);
		get.delayx = () => 0;
	}
	if (observe) {
		const { observeMatch } = await import("/tests/harness/observe.mjs");
		window.readObservations = await observeMatch({ game, lib, get, pool, enabled, _status });
	}
	const seen = new WeakSet();
	const describe = player => player && ({
		seat: player.getSeatNum?.(), main: player.name1, deputy: player.name2,
	});
	const describeCard = card => card && ({
		name: card.name, suit: card.suit, number: card.number, nature: card.nature,
	});
	// Forward immediately so a blocked renderer cannot erase the last play.
	const originalLog = game.log;
	game.log = function (...args) {
		const result = originalLog.apply(this, args);
		const text = ui.sidebar?.firstChild?.textContent;
		if (text && !experiment?.paired) void window.savePlay("gameLog", { eventIndex: events, text });
		return result;
	};
	// 选将结束后即保存初始配将。浏览器第一次轮询前可能已移除副将，士兵不应替代选将记录。
	let openingSeats;
	function captureSeats() {
		if (openingSeats || !game.me?.name1 || !game.players.every(p => p.name1 && p.name2)) return;
		openingSeats = game.players.map(p => [p.name1, p.name2]);
	}
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (!event || seen.has(event)) return;
		// 选将前开启托管，让引擎为我方也走 chooseCharacter 的随机配对分支。
		if (event.name === "chooseCharacter") game.me.guozhanSeatOwner = "bot";
		if (event.name === "chooseCharacter" && !_status.auto) {
			ui.click.auto("forced");
			// Headless games use DOM state, not paint or CSS transitions.
			if (fast || experiment?.paired) {
				document.body.style.display = "none";
				ui.refresh = () => {}; // Only forces a computed opacity read.
			}
		}
		captureSeats();
		seen.add(event);
		events++;
		const entry = {
			event: event.name, skill: event.skill, seat: event.player?.getSeatNum?.(),
			parent: event.parent?.name, trigger: event.triggername, card: event.card?.name,
			target: event.target?.getSeatNum?.(),
		};
		recent.push(entry);
		if (["useCard", "respond", "useSkill", "logSkillBegin", "useCardToTarget"].includes(event.name)) {
			if (!experiment?.paired) void window.savePlay("cardHistory", {
				eventIndex: events, round: game.roundNumber, phase: game.phaseNumber,
				...entry, player: describe(event.player), card: describeCard(event.card),
				cards: event.cards?.map?.(describeCard), target: describe(event.target),
				targets: event.targets?.map?.(describe), parentSkill: event.parent?.skill,
			});
		}
		if (recent.length > 30) recent.shift();
	});
	let deckAudit;
	const originalCards = ui.create.cards;
	ui.create.cards = function (...args) {
		const result = originalCards.apply(this, args);
		if (experiment?.paired || observe || deck === "hanjin" || deck === "hanjin_shibei") {
			const declared = lib.card.list.map(card => card.slice(0, 5));
			const tags = [...new Set([
				...declared.flatMap(c => c[4] || []),
				...Object.keys(_status.cardtag || {}).filter(tag => tag.startsWith("yingbian_") || tag === "lianheng" || tag === "guo"),
			])];
			const actual = Array.from(ui.cardPile.childNodes).map(c => [c.suit, c.number, c.name, c.nature ?? null, tags.filter(tag => c.hasTag(tag))]);
			const key = c => JSON.stringify([c[0], c[1], c[2], c[3] || null, [...(c[4] || [])].sort()]);
			const expected = declared.map(key).sort(), realized = actual.map(key).sort();
			deckAudit = {
				mode: _status.mode, declared: declared.length, actual: actual.length,
				exact: JSON.stringify(expected) === JSON.stringify(realized),
				active: [...get.guozhanActiveFactions()], adaptation: deck === "hanjin" && adaptation,
			};
			if (!deckAudit.exact) throw Error("实际牌堆与定义不一致 "+JSON.stringify(deckAudit));
		}
		return result;
	};
	window.readDeck = () => deckAudit;
	let ending;
	const over = game.over;
	game.over = function (result, ...args) {
		const ret = over.call(this, result, ...args);
		ending = { result: String(result), round: game.roundNumber, phase: game.phaseNumber };
		return ret;
	};
	window.matchAudit = () => ({
		events, recent, ending, over: !!_status.over, auto: !!_status.auto,
		round: game.roundNumber, phase: game.phaseNumber, alive: game.players.length,
	});
	window.readSeats = () => {
		captureSeats();
		if (!openingSeats) return;
		const seats = openingSeats;
		if (seats.length !== 8 || new Set(seats.flat()).size !== 16 || seats.flat().some(id => !pool.has(id))) throw Error("座次或分包异常 " + JSON.stringify(seats));
		if (!_status.auto) throw Error("托管未开启");
		return seats;
	};
	if (experiment) {
		const { installAIExperiment } = await import("/tests/harness/ai-experiment.mjs");
		const paired = experiment.paired && await import("/tests/harness/paired-game.mjs");
		const registry = paired ? await paired.installPaired({ game, get, lib, _status, ui }, experiment) : undefined;
		const observer = installAIExperiment({ ai, game, ui, get, lib, _status, eventIndex: () => events },
			{ ...experiment, packs: enabled.slice(), pool: [...pool].sort() }, registry);
		if (!experiment.common) window.readAIExperiment = observer.snapshot;
		window.ai02OpeningScope = observer.scopeOpening;
		const freezeError = () => { void window.saveAIError({ ...observer.failureContext(), recent: recent.slice() }); };
		for (const name of ["noname-error-report", "error", "unhandledrejection"]) window.addEventListener(name, freezeError);
		// Only the runner holds the handle. Do not publish assignments on window.
		if (experiment.common) return observer.snapshot;
	}
	return enabled;
}
