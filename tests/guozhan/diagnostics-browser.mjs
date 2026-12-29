import assert from "node:assert/strict";
import { launchBrowser } from "./harness/browser.mjs";
import { createDiagnostics, installDiagnostics, acceptPageError, stackFrameLimit } from "./harness/diagnostics.mjs";

const browser = await launchBrowser();
try {
	for (const value of [undefined, "500"]) {
		const limit = stackFrameLimit(value);
		const report = createDiagnostics(limit);
		const page = await browser.newPage();
		try {
			await installDiagnostics(page, report);
			page.on("pageerror", error => acceptPageError(report, error));
			await page.goto("data:text/html,<title>Harness diagnostics</title>");
			assert.equal(await page.evaluate(() => Error.stackTraceLimit), limit);
			await page.evaluate(() => {
				const card = { name: "sha", suit: "spade", number: 7 };
				const player = { seatNum: 2, name1: "main", name2: "deputy", hp: 3, maxHp: 4,
					getCards: zone => zone === "h" ? [card] : [] };
				const event = { name: "chooseToUse", skill: "recursive_test", player, card };
				const recent = [{ event: "useCard", skill: "recursive_test" }];
				const game = { players: [player], dead: [], roundNumber: 3, phaseNumber: 8 };
				const status = { event, currentPhase: player };
				window.guozhanDiagnosticState = () => ({ game, status, recent, events: 25 });
				// Mutation in a later listener must not alter the captured state.
				window.addEventListener("error", () => {
					player.hp = 1;
					card.name = "shan";
					event.skill = "later";
					recent[0].event = "later";
					window.dispatchEvent(new CustomEvent("noname-error-report", { detail: "formatted diagnostic" }));
					window.errorObserved = true;
				}, { once: true });
				window.addEventListener("unhandledrejection", () => {
					window.rejectionObserved = true;
				}, { once: true });
				// Real asynchronous uncaught V8 RangeError, not a synthetic stack.
				setTimeout(function recursive_test() { recursive_test(); }, 0);
			});
			await page.waitForFunction(() => window.errorObserved);
			await page.evaluate(() => window.flushGuozhanDiagnostics());
			assert.equal(report.exceptionCount, 1);
			const first = report.exceptionSnapshots[0];
			assert.match(first.rawStack, /RangeError: Maximum call stack size exceeded/);
			assert.equal(first.stackFrameCount, limit);
			assert.equal(report.rawExceptionStack, first.rawStack);
			assert.equal(report.rawStackSource, "browser");
			assert.equal(report.gameErrorReport, "formatted diagnostic");
			assert.equal(first.snapshot.players[0].hp, 3);
			assert.equal(first.snapshot.players[0].hand[0].name, "sha");
			assert.equal(first.snapshot.event.skill, "recursive_test");
			assert.equal(first.snapshot.recent[0].event, "useCard");
			assert.equal(first.snapshot.eventIndex, 25);
			assert.equal(first.snapshot.round, 3);
			assert.equal(first.snapshot.phase, 8);
			await page.evaluate(() => { Promise.reject(new Error("rejection test")); });
			await page.waitForFunction(() => window.rejectionObserved);
			await page.evaluate(() => window.flushGuozhanDiagnostics());
			assert.equal(report.exceptionCount, 2);
			assert.equal(report.exceptionSnapshots[1].type, "unhandledrejection");
			assert.equal(report.exceptionSnapshots[1].snapshot.players[0].hp, 1);
			assert.equal(report.exceptionSnapshots[0].snapshot.players[0].hp, 3);
			assert.equal(report.rawExceptionStack, first.rawStack);
			console.log("PASS browser diagnostics: " + limit + " actual V8 frames, frozen state, rejection and mapped report");
		} finally {
			await page.close();
		}
	}
} finally {
	await browser.close();
}
