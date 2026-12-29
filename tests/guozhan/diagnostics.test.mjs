import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_STACK_FRAMES, MAX_STACK_FRAMES, MAX_EXCEPTION_SNAPSHOTS, stackFrameLimit, createDiagnostics, acceptDiagnostic, acceptPageError, initializeDiagnostics } from "./harness/diagnostics.mjs";

test("default 100, configurable 500, strict valid range", () => {
	assert.equal(stackFrameLimit(), 100);
	assert.equal(stackFrameLimit("500"), 500);
	assert.equal(stackFrameLimit("1"), 1);
	for (const invalid of ["", "0", "-1", "501", "99.5", "NaN", "Infinity"]) {
		assert.throws(() => stackFrameLimit(invalid), /stack-frames/);
	}
});

test("raw browser stack takes priority over Playwright fallback; mapped report remains separate", () => {
	const report = createDiagnostics(DEFAULT_STACK_FRAMES);
	acceptPageError(report, { stack: "Playwright stack" });
	acceptDiagnostic(report, { kind: "exception", rawStack: "raw first", snapshot: { eventIndex: 4 } });
	acceptDiagnostic(report, { kind: "gameReport", text: "mapped report" });
	acceptDiagnostic(report, { kind: "exception", rawStack: "raw later", snapshot: { eventIndex: 9 } });
	assert.equal(report.rawExceptionStack, "raw first");
	assert.equal(report.rawStackSource, "browser");
	assert.equal(report.gameErrorReport, "mapped report");
	assert.equal(report.exceptionStack, "mapped report");
	assert.equal(report.exceptionSnapshots[0].snapshot.eventIndex, 4);
	assert.equal(report.exceptionSnapshots[1].snapshot.eventIndex, 9);
	assert.equal(report.exceptionCount, 2);
});

test("snapshot retention is bounded but count remains complete", () => {
	const report = createDiagnostics(MAX_STACK_FRAMES);
	for (let i = 0; i < MAX_EXCEPTION_SNAPSHOTS + 4; i++) {
		acceptDiagnostic(report, { kind: "exception", rawStack: String(i), snapshot: { eventIndex: i } });
	}
	assert.equal(report.exceptionCount, MAX_EXCEPTION_SNAPSHOTS + 4);
	assert.equal(report.exceptionSnapshots.length, MAX_EXCEPTION_SNAPSHOTS);
	assert.equal(report.exceptionSnapshots[0].snapshot.eventIndex, 0);
	assert.equal(report.exceptionSnapshots.at(-1).snapshot.eventIndex, MAX_EXCEPTION_SNAPSHOTS - 1);
});

test("a formatted-only report does not fabricate raw stack or an exception-time snapshot", () => {
	const report = createDiagnostics(DEFAULT_STACK_FRAMES);
	acceptDiagnostic(report, { kind: "gameReport", text: "delayed" });
	assert.equal(report.rawExceptionStack, undefined);
	assert.equal(report.exceptionCount, 0);
	assert.deepEqual(report.exceptionSnapshots, []);
});

test("synchronous capture copies state before mutation and handles missing/broken state", async () => {
	const oldLimit = Error.stackTraceLimit;
	const oldWindow = globalThis.window;
	const report = createDiagnostics(100);
	const handlers = new Map();
	globalThis.window = {
		addEventListener(type, callback) {
			if (!handlers.has(type)) handlers.set(type, []);
			handlers.get(type).push(callback);
		},
		saveGuozhanDiagnostic(payload) { acceptDiagnostic(report, payload); },
	};
	try {
		initializeDiagnostics({ limit: 100, maxSnapshots: MAX_EXCEPTION_SNAPSHOTS });
		const player = { seatNum: 1, name1: "main", name2: "deputy", hp: 3, maxHp: 4, skills: ["skill"],
			getCards(zone) { if (zone === "e") throw Error("unavailable"); return zone === "h" ? [card] : []; } };
		const card = { name: "sha", suit: "spade", number: 7 };
		const parent = { name: "phaseUse", skill: "parentSkill" };
		parent.parent = parent;
		const event = { name: "chooseToUse", player, target: player, card, parent, skill: "testSkill" };
		const recent = Array.from({ length: 35 }, (_, i) => ({ event: "event" + i }));
		const game = { players: [player], dead: [], roundNumber: 2, phaseNumber: 5 };
		const status = { event, currentPhase: player, auto: true };
		window.guozhanDiagnosticState = () => ({ game, status, recent, events: 35 });
		handlers.get("error")[0]({ target: {}, error: Error("resource") });
		assert.equal(report.exceptionCount, 0);
		handlers.get("error")[0]({ target: window, error: Error("real error") });
		player.hp = 1;
		player.skills.push("later");
		card.name = "shan";
		recent[34].event = "later";
		event.skill = "later";
		const capture = report.exceptionSnapshots[0];
		assert.equal(capture.snapshot.availability, "captured");
		assert.equal(capture.snapshot.eventIndex, 35);
		assert.equal(capture.snapshot.players[0].hp, 3);
		assert.deepEqual(capture.snapshot.players[0].skills, ["skill"]);
		assert.equal(capture.snapshot.players[0].hand[0].name, "sha");
		assert.equal(capture.snapshot.players[0].equip, null);
		assert.equal(capture.snapshot.event.skill, "testSkill");
		assert.equal(capture.snapshot.eventChain[1].skill, "parentSkill");
		assert.equal(capture.snapshot.eventChainTruncated, true);
		assert.equal(capture.snapshot.recent.length, 30);
		assert.equal(capture.snapshot.recent.at(-1).event, "event34");
		delete window.guozhanDiagnosticState;
		window.captureGuozhanException("scenario", Error("before setup"));
		assert.equal(report.exceptionSnapshots[1].snapshot.availability, "unavailable");
		await window.flushGuozhanDiagnostics();
	} finally {
		Error.stackTraceLimit = oldLimit;
		if (oldWindow === undefined) delete globalThis.window;
		else globalThis.window = oldWindow;
	}
});
