// 国战对局共用一个解码器和输出端。缓存的是可复用的 PCM，播放节点只用一次。
const buffers = new Map();
const pending = new Map();
const warmQueue = new Set();
const maxBytes = 32 * 1024 * 1024;
const timeout = 3000;
let bytes = 0;
let warming = 0;
let context;
let output;
let musicElement;
let musicGain;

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

// 在触摸或点击的同步回调里执行。首次进入和系统打断后的下一次操作都可解锁。
export function unlockShortAudio() {
	if (context?.state === "running" || document.hidden || !window.AudioContext || !window.AbortController || !window.fetch) return;
	try {
		if (!context || context.state === "closed") {
			context = new AudioContext();
			output = context.createGain();
			output.connect(context.destination);
			// 手机回到前台时先尝试恢复，仍需手势时由下一次点击解锁。
			const active = context;
			const restore = () => {
				if (active.state === "closed") document.removeEventListener("visibilitychange", restore);
				else if (!document.hidden && active.state !== "running") active.resume().catch(() => {});
			};
			document.addEventListener("visibilitychange", restore);
		}
		if (context.state !== "running") context.resume().catch(() => {});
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
	if (!context || context.state !== "running") return false;
	const deadline = Date.now() + timeout;
	warmQueue.delete(url);
	load(url).then(buffer => {
		if (Date.now() >= deadline || document.hidden || context.state !== "running" || !canPlay()) return;
		output.gain.value = volume();
		const source = context.createBufferSource();
		source.buffer = buffer;
		source.connect(output);
		source.onended = () => source.disconnect();
		source.start();
		started();
	}).catch(error => {
		if (error.name !== "AbortError" && Date.now() < deadline) failed(error);
	});
	return true;
}
