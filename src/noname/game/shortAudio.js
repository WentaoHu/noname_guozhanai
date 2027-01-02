// 国战对局共用一个解码器和输出端。缓存的是可复用的 PCM，播放节点只用一次。
const buffers = new Map();
const pending = new Map();
const warmQueue = new Set();
const playing = new Set();
const maxBytes = 32 * 1024 * 1024;
const timeout = 3000;
const recoveryDelay = 200;
let bytes = 0;
let warming = 0;
let context;
let output;
let musicElement;
let musicGain;
let generation = 0;
let recovering = false;
let recoveryTimer;
let needsRestart = false;

// 部分手机允许写入 volume 但读回仍为 1。保留流式播放，改用独立增益调节。
export function setMusicVolume(audio, volume) {
	if (!audio) return;
	audio.muted = volume === 0;
	if (musicElement === audio) {
		musicGain.gain.value = volume;
		return;
	}
	audio.volume = volume;
	if (audio.volume === volume || !context?.createMediaElementSource) return;
	// 外站曲目接入 Web Audio 时可能因跨域限制而无声。
	if (audio.src && /^https?:/.test(audio.src) && new URL(audio.src).origin !== location.origin) return;
	try {
		const gain = context.createGain();
		gain.gain.value = volume;
		const source = context.createMediaElementSource(audio);
		source.connect(gain);
		gain.connect(context.destination);
		musicElement = audio;
		musicGain = gain;
	} catch {
		// 无法接入 Web Audio 时仍可用媒体元素静音。
	}
}

export function setEffectVolume(volume) {
	if (output) output.gain.value = volume;
}

function interruptShortAudio() {
	if (!context) return;
	generation++;
	recovering = true;
	needsRestart = false;
	clearTimeout(recoveryTimer);
	recoveryTimer = undefined;
	for (const source of playing) {
		source.onended = null;
		source.stop();
		source.disconnect();
	}
	playing.clear();
}

function restoreShortAudio(fromGesture = false, restart = false) {
	const active = context;
	if (!active || active.state === "closed" || document.hidden) return;
	if (!recovering && active.state === "running") return;
	if (recoveryTimer !== undefined && !fromGesture) return;

	const reset = restart || (fromGesture && (needsRestart || active.state === "interrupted"));
	// 两个调用都留在当前手势内。部分手机的 resume() 会一直等待用户激活。
	if (reset) {
		needsRestart = false;
		active.suspend().catch(() => {});
	}
	if (reset || active.state !== "running") active.resume().catch(() => {});
	if (recoveryTimer !== undefined && !reset) return;

	clearTimeout(recoveryTimer);
	const before = active.currentTime;
	recovering = true;
	recoveryTimer = setTimeout(() => {
		recoveryTimer = undefined;
		if (active !== context || document.hidden) return;
		if (active.state === "running" && active.currentTime > before) {
			recovering = false;
			needsRestart = false;
			pump();
		} else if (!reset && active.state === "running") {
			// WebKit 偶尔显示 running，但音频时钟仍被冻结。
			restoreShortAudio(false, true);
		} else {
			needsRestart = true;
		}
	}, recoveryDelay);
}

function onAudioVisibilityChange() {
	if (document.hidden) interruptShortAudio();
	else onAudioForeground();
}

function onAudioForeground() {
	restoreShortAudio();
}

// 在触摸或点击的同步回调里执行。首次进入和系统打断后的下一次操作都可解锁。
export function unlockShortAudio() {
	if ((context?.state === "running" && !recovering) || document.hidden || !window.AudioContext || !window.AbortController || !window.fetch) return;
	try {
		if (!context || context.state === "closed") {
			context = new AudioContext();
			output = context.createGain();
			output.connect(context.destination);
			document.addEventListener("visibilitychange", onAudioVisibilityChange);
			window.addEventListener("pagehide", interruptShortAudio);
			window.addEventListener("pageshow", onAudioForeground);
			window.addEventListener("focus", onAudioForeground);
			recovering = false;
			needsRestart = false;
			clearTimeout(recoveryTimer);
			recoveryTimer = undefined;
			if (context.state !== "running") context.resume().catch(() => {});
		} else {
			restoreShortAudio(true);
		}
		pump();
		return true;
	} catch {
		// 无法初始化 Web Audio 的环境沿用原有播放器。
		context?.close().catch(() => {});
		context = null;
	}
}

function remember(url, buffer) {
	const size = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
	if (size > maxBytes) return;
	while (bytes + size > maxBytes) {
		const oldest = buffers.keys().next().value;
		bytes -= buffers.get(oldest).size;
		buffers.delete(oldest);
	}
	buffers.set(url, { buffer, size });
	bytes += size;
}

async function decode(url, controller) {
	const response = await fetch(url, { signal: controller.signal });
	if (!response.ok) throw Error("音频加载失败 " + response.status);
	return context.decodeAudioData(await response.arrayBuffer());
}

function request(url) {
	const controller = new AbortController();
	let timer;
	const expired = new Promise((_, reject) => {
		timer = setTimeout(() => {
			controller.abort();
			reject(new DOMException("短音频加载超时", "AbortError"));
		}, timeout);
	});
	return Promise.race([decode(url, controller), expired])
		.then(buffer => {
			remember(url, buffer);
			return buffer;
		})
		.finally(() => {
			clearTimeout(timer);
			pending.delete(url);
		});
}

function load(url) {
	const hit = buffers.get(url);
	if (hit) {
		// 常用音频放到末尾，超出预算时先释放最久未使用的声音。
		buffers.delete(url);
		buffers.set(url, hit);
		return Promise.resolve(hit.buffer);
	}
	if (!pending.has(url)) pending.set(url, request(url));
	return pending.get(url);
}

// 预热最多并发三个请求，正在出牌时直接复用同一个请求，或跳过等待队列。
function pump() {
	while (context && warming < 3 && warmQueue.size) {
		const url = warmQueue.values().next().value;
		warmQueue.delete(url);
		warming++;
		load(url).catch(() => {}).finally(() => {
			warming--;
			pump();
		});
	}
}

export function warmShortAudio(url) {
	if (!buffers.has(url) && !pending.has(url)) warmQueue.add(url);
	pump();
}

// 返回 false 表示浏览器需要原有的媒体元素播放路径。
export function playShortAudio(url, { volume, canPlay, started, failed }) {
	if (document.hidden) return true;
	if (!context || recovering || context.state !== "running") return false;
	const active = context;
	const requestedIn = generation;
	const deadline = Date.now() + timeout;
	const isCurrent = () => requestedIn === generation && active === context && !document.hidden && Date.now() < deadline;
	warmQueue.delete(url);
	load(url).then(buffer => {
		if (!isCurrent() || recovering || active.state !== "running" || !canPlay()) return;
		output.gain.value = volume();
		const source = active.createBufferSource();
		source.buffer = buffer;
		source.connect(output);
		source.onended = () => {
			playing.delete(source);
			source.disconnect();
		};
		source.start();
		playing.add(source);
		started();
	}).catch(error => {
		if (error.name !== "AbortError" && isCurrent()) failed(error);
	});
	return true;
}
