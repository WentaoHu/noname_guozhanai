import assert from "node:assert/strict";
import { test } from "node:test";

async function setup(t) {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const document = Object.assign(new EventTarget(), { hidden: false });
	const window = new EventTarget();
	const context = {
		state: "running",
		currentTime: 1,
		createGain: () => ({ gain: {}, connect() {} }),
		createBufferSource: () => ({ connect() {}, disconnect() {}, start() {}, stop() {} }),
		decodeAudioData: async () => ({ length: 1, numberOfChannels: 1 }),
		async suspend() { this.state = "suspended"; },
		async resume() { this.state = "running"; },
	};
	t.mock.method(context, "suspend");
	t.mock.method(context, "resume");
	function AudioContext() { return context; }
	Object.assign(globalThis, { document, window: Object.assign(window, { AudioContext, AbortController, fetch }), AudioContext });
	t.after(() => {
		delete globalThis.document;
		delete globalThis.window;
		delete globalThis.AudioContext;
	});
	t.mock.method(globalThis, "fetch", async () => new Response(new Uint8Array([0])));
	const audio = await import(`../../apps/core/noname/game/shortAudio.js?${encodeURIComponent(t.name)}`);
	audio.unlockShortAudio();
	return {
		context,
		audio,
		show(visible) {
			document.hidden = !visible;
			document.dispatchEvent(new Event("visibilitychange"));
		},
	};
}

const effect = "/audio/effect/recover.mp3";
const options = { volume: () => 1, canPlay: () => true, started() {}, failed: assert.fail };

test("restarts a foreground audio clock stuck in running state", async t => {
	const { context, audio, show } = await setup(t);
	show(false);
	show(true);
	const handled = audio.playShortAudio(effect, options);
	await new Promise(setImmediate);
	assert.equal(handled, false);
	t.mock.timers.tick(200);
	assert.equal(context.suspend.mock.callCount(), 1);
	assert.equal(context.resume.mock.callCount(), 1);
	context.currentTime++;
	t.mock.timers.tick(200);
	assert.equal(audio.playShortAudio(effect, options), true);
	await new Promise(setImmediate);
});

test("retries an interrupted context in the next gesture when resume is pending", async t => {
	const { context, audio, show } = await setup(t);
	context.resume.mock.mockImplementationOnce(() => new Promise(() => {}));
	context.state = "interrupted";
	show(false);
	show(true);
	t.mock.timers.tick(200);
	assert.equal(audio.playShortAudio(effect, options), false);
	audio.unlockShortAudio();
	assert.equal(context.suspend.mock.callCount(), 1);
	assert.equal(context.resume.mock.callCount(), 2);
	context.currentTime++;
	t.mock.timers.tick(200);
	assert.equal(audio.playShortAudio(effect, options), true);
	await new Promise(setImmediate);
});

test("discards a sound that finished decoding after a quick background round trip", async t => {
	const { context, audio, show } = await setup(t);
	const started = t.mock.fn();
	const decode = Promise.withResolvers();
	context.decodeAudioData = () => decode.promise;
	assert.equal(audio.playShortAudio(effect, { ...options, started }), true);
	show(false);
	show(true);
	context.currentTime++;
	t.mock.timers.tick(200);
	decode.resolve({ length: 1, numberOfChannels: 1 });
	await new Promise(setImmediate);
	assert.equal(context.suspend.mock.callCount(), 0);
	assert.equal(started.mock.callCount(), 0);
	assert.equal(audio.playShortAudio(effect, { ...options, started }), true);
	await new Promise(setImmediate);
	assert.equal(started.mock.callCount(), 1);
});
