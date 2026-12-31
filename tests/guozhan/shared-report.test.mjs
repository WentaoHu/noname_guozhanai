import { planDecks } from "./deck-plan.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { evaluate, inspectBatch, sealReports } from "./shared-report.mjs";
import { predictShan } from "./harness/observe.mjs";
import { fingerprint, verifyWeb } from "./web-build.mjs";

const settings = { deck: "hanjin", packs: ["guozhan_hanjin_jin"], adaptation: true };
const visible = { hand: 2, known: [] };
const fixture = () => ({
	status: "finished", errors: [], exceptionCount: 0, state: { over: true, ending: {}, events: 100 },
	observations: {
		events: 100, pending: 0, packs: settings.packs, pool: [], mode: "hanjin", adaptation: true, jin: true,
		reveals: [{ index: 5, legal: ["pass"], controls: ["pass"], choice: "pass" }],
		identities: [{ index: 11, group: "unknown", actual: "wu", probabilities: { wu: 0.5, wei: 0.5 } }],
		responses: [{ index: 55, visible, forecast: predictShan(visible), held: true, played: false }],
	},
});

test("Offline labels cannot influence a public probability", () => {
	const g = fixture();
	const response = g.observations.responses[0];
	assert.equal(predictShan(response.visible), predictShan({ ...response.visible, held: false, played: true }));
	assert.equal(evaluate(g, settings, []).response.status, "pass");
	response.model = { pHeld: 1, pPlay: 1, evidence: { actualHand: ["shan"] } };
	assert.equal(evaluate(g, settings, []).response.status, "fail");
	delete response.model;
	response.visible.held = true;
	assert.equal(evaluate(g, settings, []).response.status, "fail");
});

test("Failures are independent and empty decisions have no passing verdict", () => {
	const g = fixture();
	g.observations.reveals[0].choice = "invalid";
	g.observations.identities = [];
	const checks = evaluate(g, settings, []);
	assert.deepEqual(checks.reveal.failures, [5]);
	assert.equal(checks.identity.status, "no-opportunity");
	assert.equal(checks.stability.status, "pass");
	delete g.observations.responses[0].played;
	assert.equal(evaluate(g, settings, []).response.status, "missing");
	g.resourceErrors = 1;
	assert.equal(evaluate(g, settings, []).stability.status, "fail");
	g.resourceErrors = 0;
	g.state.over = false;
	assert.equal(evaluate(g, settings, []).stability.status, "fail");
});

test("Reject a different deck, disabled Jin or substituted ID", () => {
	const roster = Array.from({ length: 16 }, (_, i) => ({ id: "id" + i, pack: settings.packs[0], group: "jin" }));
	const g = fixture();
	g.observations.pool = roster.map(row => row.id).sort();
	g.seats = Array.from({ length: 8 }, (_, i) => [roster[2*i].id, roster[2*i+1].id]);
	g.deck = { mode: settings.deck, actual: 180, declared: 180, exact: true, adaptation: true };
	const pool = () => evaluate(g, settings, roster).pool.status;
	assert.equal(pool(), "pass");
	g.deck.mode = "normal";
	assert.equal(pool(), "fail");
	g.deck.mode = settings.deck;
	g.observations.jin = false;
	assert.equal(pool(), "fail");
	g.observations.jin = true;
	g.observations.pool[0] = "archived";
	assert.equal(pool(), "fail");
});

async function scratch(t) {
	const dir = await mkdtemp(join(tmpdir(), "guozhan-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	return dir;
}

test("Missing or changed reports cannot be consumed", async t => {
	const dir = await scratch(t);
	await writeFile(join(dir, "summary.json"), '{"requested":1}');
	await assert.rejects(sealReports(dir, 1, {}), /ENOENT/);
	await writeFile(join(dir, "game-1.json"), "{}");
	await writeFile(join(dir, "ai-report.json"), "{}");
	await sealReports(dir, 1, {});
	await writeFile(join(dir, "summary.json"), "{}");
	await assert.rejects(inspectBatch(dir), /digest mismatch/);
});

test("Verify commit and lock, detect tampering and partial transfer", async t => {
	const dir = await scratch(t);
	const file = join(dir, "build-version.json");
	const inputs = { commit: "head", lock: "lock", workspace: "clean", node: "24", command: "build:web" };
	await writeFile(file, JSON.stringify({ commit: inputs.commit }));
	await writeFile(join(dir, "index.html"), "original");
	const manifest = { inputs, artifact: await fingerprint(dir) };
	await verifyWeb(manifest, inputs, dir);
	for (const key of Object.keys(inputs)) await assert.rejects(verifyWeb(manifest, { ...inputs, [key]: "changed" }, dir));
	await writeFile(join(dir, "index.html"), "mutated!");
	await assert.rejects(verifyWeb(manifest, inputs, dir), /digest/);
	await writeFile(file, JSON.stringify({ commit: "other" }));
	await assert.rejects(verifyWeb(manifest, inputs, dir), /commit/);
	await rm(file);
	await assert.rejects(verifyWeb(manifest, inputs, dir), /ENOENT/);
});

test("Keep all 3+2+3 games with separate mode and adaptation labels", () => {
	const flags = { deck: "hanjin", "no-adaptation-games": "2", "shibei-games": "3" };
	const plan = planDecks(flags, 8, null);
	assert.deepEqual(Array.from({ length: 8 }, (_, i) => plan.at(i + 1)), [
		...Array(3).fill({ deck: "hanjin", adaptation: true }),
		...Array(2).fill({ deck: "hanjin", adaptation: false }),
		...Array(3).fill({ deck: "hanjin_shibei", adaptation: false }),
	]);
	assert.throws(() => planDecks(flags, 8, { seed: 1 }));
	assert.throws(() => planDecks(flags, 5, null));
	assert.throws(() => planDecks({ ...flags, deck: "normal" }, 8, null));
});
