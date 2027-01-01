import assert from "node:assert/strict";
import test from "node:test";
import { createRoomSettingsDraft } from "../../../../apps/core/noname/ui/create/menu/roomSettingsDraft.js";
import { draftCase, invalidSettings, projection } from "./samples.mjs";

const { snapshot, request } = draftCase;
const shi = "guozhanPool.packs.guozhan_shi";
const arrow = "guozhanPool.packs.guozhan_bingqing_shi";
const create = overrides => createRoomSettingsDraft({
	projection,
	snapshot,
	context: request,
	createRequestId: () => request.requestId,
	...overrides,
});

test("F1 draftCase projects only explicitly edited paths and owns copies of all arrays", async () => {
	const saved = {
		...snapshot,
		revision: 4,
		settings: {
			...snapshot.settings,
			banned: [],
			guozhanPool: {
				...snapshot.settings.guozhanPool,
				packs: { ...snapshot.settings.guozhanPool.packs, guozhan_shi: false },
			},
		},
	};
	let sent;
	const editor = create({ submit: async value => {
		sent = value;
		return { ok: true, value: { snapshot: saved, application: "rejoinRequired" } };
	} });
	const copy = editor.get("guozhanPool");
	copy.packs.guozhan_shi = false;
	editor.get("banned").pop();
	assert.equal(editor.get(shi), true);
	assert.deepEqual(editor.get("banned"), ["gz_caocao"]);
	assert.equal(editor.set(shi, false).ok, true);
	const bans = [];
	assert.equal(editor.set("banned", bans).ok, true);
	bans.push("gz_liubei");
	assert.equal((await editor.commit()).ok, true);
	assert.deepEqual(sent, request);
	assert.deepEqual(editor.get("banned"), draftCase.expected.running.banned);
	assert.equal(editor.get(arrow), draftCase.expected.running.guozhanPool.packs.guozhan_bingqing_shi);
	assert.deepEqual(editor.state().snapshot.temporaryPaths, draftCase.expected.temporaryPaths);
	assert.equal(editor.state().application, "rejoinRequired");
	assert.equal(editor.state().canEdit, false);
	assert.deepEqual(snapshot.settings.banned, ["gz_caocao"]);
	assert.equal(snapshot.settings.guozhanPool.packs.guozhan_shi, true);
});

function singleLeaf(object, path = []) {
	const [[key, value]] = Object.entries(object);
	const keys = [...path, key];
	return value && typeof value === "object" && !Array.isArray(value) ? singleLeaf(value, keys) : [keys.join("."), value];
}

test("F1 invalidSettings, read-only clients and prototype paths cannot enter a request", () => {
	const editor = create();
	for (const [settings, error] of invalidSettings) {
		assert.equal(editor.set(...singleLeaf(settings)).error.code, error);
	}
	for (const path of ["__proto__.added", "constructor.prototype.added", "guozhanPool.__proto__.added"]) {
		assert.equal(editor.set(path, true).error.code, "UNKNOWN_KEY");
	}
	assert.deepEqual(editor.state().changedPaths, []);
	const readOnly = create({ snapshot: { ...snapshot, canEdit: false } });
	assert.equal(readOnly.set(shi, false).error.code, "FORBIDDEN");
	assert.equal(readOnly.get(shi), true);
});

test("cancel and permission or room changes discard drafts and ignore late replies", async () => {
	for (const end of ["cancel", "permission", "room"]) {
		const releases = [];
		const deferred = Promise.withResolvers();
		const editor = create({ submit: () => deferred.promise, release: value => releases.push(value) });
		editor.set(shi, false);
		const saved = editor.commit();
		await Promise.resolve();
		if (end === "cancel") await editor.cancel();
		if (end === "permission") editor.update({ ...snapshot, canEdit: false });
		if (end === "room") editor.update(snapshot, { ...request, generation: request.generation + 1 });
		deferred.resolve({ ok: true, value: { snapshot: { ...snapshot, revision: 99 }, application: "applied" } });
		assert.equal((await saved).ok, false, end);
		assert.equal(editor.state().snapshot.revision, snapshot.revision, end);
		assert.deepEqual(editor.state().changedPaths, [], end);
		assert.equal(editor.get(shi), true, end);
		if (end === "room") await editor.cancel();
		assert.equal(releases.length, Number(end !== "permission"), end);
		assert.equal(create().get(shi), true, end);
	}
});

test("validation failure keeps the draft, conflict locks its version and a lost reply retries its request ID", async () => {
	const sent = [];
	const replies = [
		{ ok: false, error: { code: "NO_PAIRS", path: shi } },
		new Error("mock missing reply"),
		{ ok: false, error: { code: "REVISION_CONFLICT", revision: 4 }, value: { snapshot: { ...snapshot, revision: 4 } } },
	];
	let requestId = 0;
	const editor = create({ createRequestId: () => String(++requestId), submit: async request => {
		sent.push(request);
		const result = replies.shift();
		if (result instanceof Error) throw result;
		return result;
	} });
	editor.set(shi, false);
	assert.equal((await editor.commit()).error.code, "NO_PAIRS");
	assert.equal(editor.get(shi), false);
	editor.set("banned", []);
	assert.equal((await editor.commit()).error.code, "TRANSPORT_FAILED");
	assert.equal((await editor.commit()).error.code, "REVISION_CONFLICT");
	assert.deepEqual(sent[1], sent[2]);
	assert.notEqual(sent[0].requestId, sent[1].requestId);
	assert.equal(editor.get(shi), false);
	assert.equal(editor.state().snapshot.revision, 4);
	assert.equal((await editor.commit()).error.code, "REVISION_CONFLICT");
	assert.equal(sent.length, 3);
});
