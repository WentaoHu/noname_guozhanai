const buffers = /* @__PURE__ */ new Map();
const pending = /* @__PURE__ */ new Map();
const warmQueue = /* @__PURE__ */ new Set();
const playing = /* @__PURE__ */ new Set();
const maxBytes = 32 * 1024 * 1024;
const timeout = 3e3;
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
function setMusicVolume(audio, volume) {
  if (!audio) return;
  audio.muted = volume === 0;
  if (musicElement === audio) {
    musicGain.gain.value = volume;
    return;
  }
  audio.volume = volume;
  if (audio.volume === volume || !context?.createMediaElementSource) return;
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
  }
}
function setEffectVolume(volume) {
  if (output) output.gain.value = volume;
}
function interruptShortAudio() {
  if (!context) return;
  generation++;
  recovering = true;
  needsRestart = false;
  clearTimeout(recoveryTimer);
  recoveryTimer = void 0;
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
  if (recoveryTimer !== void 0 && !fromGesture) return;
  const reset = restart || fromGesture && (needsRestart || active.state === "interrupted");
  if (reset) {
    needsRestart = false;
    active.suspend().catch(() => {
    });
  }
  if (reset || active.state !== "running") active.resume().catch(() => {
  });
  if (recoveryTimer !== void 0 && !reset) return;
  clearTimeout(recoveryTimer);
  const before = active.currentTime;
  recovering = true;
  recoveryTimer = setTimeout(() => {
    recoveryTimer = void 0;
    if (active !== context || document.hidden) return;
    if (active.state === "running" && active.currentTime > before) {
      recovering = false;
      needsRestart = false;
      pump();
    } else if (!reset && active.state === "running") {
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
function unlockShortAudio() {
  if (context?.state === "running" && !recovering || document.hidden || !window.AudioContext || !window.AbortController || !window.fetch) return;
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
      recoveryTimer = void 0;
      if (context.state !== "running") context.resume().catch(() => {
      });
    } else {
      restoreShortAudio(true);
    }
    pump();
    return true;
  } catch {
    context?.close().catch(() => {
    });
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
  return Promise.race([decode(url, controller), expired]).then((buffer) => {
    remember(url, buffer);
    return buffer;
  }).finally(() => {
    clearTimeout(timer);
    pending.delete(url);
  });
}
function load(url) {
  const hit = buffers.get(url);
  if (hit) {
    buffers.delete(url);
    buffers.set(url, hit);
    return Promise.resolve(hit.buffer);
  }
  if (!pending.has(url)) pending.set(url, request(url));
  return pending.get(url);
}
function pump() {
  while (context && warming < 3 && warmQueue.size) {
    const url = warmQueue.values().next().value;
    warmQueue.delete(url);
    warming++;
    load(url).catch(() => {
    }).finally(() => {
      warming--;
      pump();
    });
  }
}
function warmShortAudio(url) {
  if (!buffers.has(url) && !pending.has(url)) warmQueue.add(url);
  pump();
}
function playShortAudio(url, { volume, canPlay, started, failed }) {
  if (document.hidden) return true;
  if (!context || recovering || context.state !== "running") return false;
  const active = context;
  const requestedIn = generation;
  const deadline = Date.now() + timeout;
  const isCurrent = () => requestedIn === generation && active === context && !document.hidden && Date.now() < deadline;
  warmQueue.delete(url);
  load(url).then((buffer) => {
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
  }).catch((error) => {
    if (error.name !== "AbortError" && isCurrent()) failed(error);
  });
  return true;
}
export {
  playShortAudio,
  setEffectVolume,
  setMusicVolume,
  unlockShortAudio,
  warmShortAudio
};
