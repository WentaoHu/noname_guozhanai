// Shared by the auto runner, deterministic scenario runner and diagnostics tests.
export const DEFAULT_STACK_FRAMES = 100;
export const MAX_STACK_FRAMES = 500;
export const MAX_EXCEPTION_SNAPSHOTS = 10;

export function stackFrameLimit(value = DEFAULT_STACK_FRAMES) {
	const limit = Number(value);
	if (!Number.isInteger(limit) || limit < 1 || limit > MAX_STACK_FRAMES) {
		throw Error("stack-frames 必须为 1–500 的整数");
	}
	return limit;
}

// This function is serialized by Playwright into the page's main realm BEFORE
// any game code executes. Keep all its helpers within the function.
export function initializeDiagnostics({ limit, maxSnapshots }) {
	Error.stackTraceLimit = limit;
	const safe = (read, fallback = null) => {
		try { return read() ?? fallback; } catch { return fallback; }
	};
	const scalar = value => ["string", "number", "boolean"].includes(typeof value) ? value : null;
	const field = (object, key) => safe(() => scalar(object?.[key]));
	const list = (value, map) => safe(() => Array.from(value ?? [], map), []);
	const fields = (object, keys) => Object.fromEntries(keys.map(key => [key, field(object, key)]));
	const playerRef = player => player ? {
		seat: field(player, "seatNum") ?? safe(() => scalar(player.getSeatNum())),
		...fields(player, ["name", "name1", "name2", "playerid", "identity"]),
	} : null;
	const cardRef = card => card ? {
		...fields(card, ["name", "suit", "number", "cardid"]),
		nature: safe(() => Array.isArray(card.nature) ? card.nature.map(scalar) : scalar(card.nature)),
	} : null;
	const cards = (player, zone) => safe(() => Array.from(player.getCards(zone), cardRef));
	const playerState = (player, dead) => ({
		...playerRef(player), dead, ...fields(player, ["hp", "maxHp", "group", "hujia"]),
		skills: list(safe(() => player.skills), scalar),
		hiddenSkills: list(safe(() => player.hiddenSkills), scalar),
		hand: cards(player, "h"), equip: cards(player, "e"), judge: cards(player, "j"),
		expansions: cards(player, "x"),
	});
	const eventRef = event => ({
		...fields(event, ["name", "step", "skill", "triggername", "num"]),
		player: playerRef(safe(() => event.player)),
		source: playerRef(safe(() => event.source)),
		target: playerRef(safe(() => event.target)),
		targets: list(safe(() => event.targets), playerRef),
		card: cardRef(safe(() => event.card)),
		cards: list(safe(() => event.cards), cardRef),
	});
	function snapshot() {
		const context = safe(() => window.guozhanDiagnosticState());
		if (!context) return { availability: "unavailable", reason: "game state not initialized" };
		const { game, status, recent, events } = context;
		const eventChain = [];
		const seen = new Set();
		let event = safe(() => status.event);
		while (event && !seen.has(event) && eventChain.length < 30) {
			seen.add(event);
			eventChain.push(eventRef(event));
			event = safe(() => event.parent);
		}
		// Only detached primitives/arrays: never serialize live game objects or
		// evaluate card-name, range, skill or other rule modifiers.
		return {
			availability: "captured",
			eventIndex: scalar(events),
			round: field(game, "roundNumber"), phase: field(game, "phaseNumber"),
			currentPhase: playerRef(safe(() => status.currentPhase)),
			auto: field(status, "auto"), over: field(status, "over"),
			event: eventChain[0] ?? null, eventChain, eventChainTruncated: !!event,
			players: [
				...list(safe(() => game.players), player => playerState(player, false)),
				...list(safe(() => game.dead), player => playerState(player, true)),
			],
			recent: list(safe(() => recent.slice(-30)), entry => Object.fromEntries(
				Object.entries(entry).map(([key, value]) => [key, scalar(value)]),
			)),
		};
	}
	const pending = new Set();
	function send(payload) {
		// The capture is synchronous; only transport to the runner is async.
		try {
			const delivery = Promise.resolve(window.saveGuozhanDiagnostic(payload)).catch(() => {});
			pending.add(delivery);
			void delivery.then(() => pending.delete(delivery));
		} catch {}
	}
	window.flushGuozhanDiagnostics = () => Promise.all([...pending]);
	let capturedCount = 0;
	window.captureGuozhanException = (type, error, message) => {
		const capturedAt = new Date().toISOString();
		const rawStack = safe(() => typeof error?.stack === "string" ? error.stack : null);
		const details = {
			type, capturedAt,
			message: field(error, "message") ?? scalar(message) ?? scalar(error) ?? "Unknown exception",
			rawStack,
			stackFrameCount: rawStack?.split("\n").filter(line => /^\s*at\s/.test(line)).length ?? 0,
		};
		if (++capturedCount <= maxSnapshots) {
			try { details.snapshot = snapshot(); }
			catch { details.snapshot = { availability: "unavailable", reason: "snapshot collection failed" }; }
		}
		send({ kind: "exception", ...details });
	};
	window.addEventListener("error", event => {
		// Resource errors (img/audio/script loads) are not JS exceptions.
		if (event.target !== window || (!event.error && !event.message)) return;
		window.captureGuozhanException("error", event.error, event.message);
	}, true);
	window.addEventListener("unhandledrejection", event => {
		window.captureGuozhanException("unhandledrejection", event.reason);
	}, true);
	// The engine builds mapped reports asynchronously. Never use this later
	// event or the dialog DOM as the source of an exception-time snapshot.
	let previous = "";
	function formatted(text) {
		if (typeof text !== "string" || !text || text === previous) return;
		previous = text;
		send({ kind: "gameReport", text });
	}
	function captureDialog() {
		formatted(document.querySelector("dialog.noname-error-dialog textarea")?.value);
	}
	window.addEventListener("noname-error-report", event => {
		formatted(event.detail);
		queueMicrotask(captureDialog);
	});
	window.addEventListener("beforetoggle", event => {
		if (event.target.matches?.("dialog.noname-error-dialog")) queueMicrotask(captureDialog);
	}, true);
	window.addEventListener("error", () => queueMicrotask(captureDialog));
	window.addEventListener("unhandledrejection", () => queueMicrotask(captureDialog));
}

export function createDiagnostics(limit) {
	return { stackFrames: limit, exceptionCount: 0, exceptionSnapshots: [] };
}

export function acceptDiagnostic(report, payload) {
	if (payload.kind === "exception") {
		report.exceptionCount++;
		if (report.exceptionSnapshots.length < MAX_EXCEPTION_SNAPSHOTS) {
			const { kind, ...entry } = payload;
			report.exceptionSnapshots.push(entry);
		}
		if (payload.rawStack && report.rawStackSource !== "browser") {
			report.rawExceptionStack = payload.rawStack;
			report.rawStackSource = "browser";
		}
		// Keep legacy field available for readers if no mapped report is produced.
		report.exceptionStack ??= payload.rawStack ?? undefined;
	} else if (payload.kind === "gameReport") {
		report.gameErrorReport = payload.text;
		report.exceptionStack = payload.text;
	}
}

export function acceptPageError(report, error) {
	const stack = error.stack || error.message;
	report.exceptionStack ??= stack;
	if (!report.rawExceptionStack) {
		report.rawExceptionStack = stack;
		report.rawStackSource = "playwright";
	}
}

export async function installDiagnostics(page, report, onReport = () => {}) {
	await page.exposeFunction("saveGuozhanDiagnostic", payload => {
		acceptDiagnostic(report, payload);
		if (payload.kind === "gameReport") onReport(payload.text);
	});
	await page.addInitScript(initializeDiagnostics, { limit: report.stackFrames, maxSnapshots: MAX_EXCEPTION_SNAPSHOTS });
}
