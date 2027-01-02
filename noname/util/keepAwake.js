const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["../../_virtual/index4.js","../../_virtual/_commonjsHelpers.js","../../node_modules/.pnpm/nosleep.js@0.12.0/node_modules/nosleep.js/src/index.js","../../node_modules/.pnpm/nosleep.js@0.12.0/node_modules/nosleep.js/src/media.js"])))=>i.map(i=>d[i]);
import { __vitePreload } from "../../_virtual/preload-helper.js";
let pendingGesture;
async function setKeepAwake(enabled, touchscreen) {
  if (window.plugins?.insomnia) {
    if (enabled) window.plugins.insomnia.keepAwake();
    else window.plugins.insomnia.allowSleepAgain();
    return;
  }
  pendingGesture?.abort();
  if (!enabled) {
    window.noSleep?.disable();
    return;
  }
  const gesture = new AbortController();
  pendingGesture = gesture;
  try {
    if (!window.noSleep) {
      const { default: NoSleep } = await __vitePreload(async () => {
        const { default: NoSleep2 } = await import("../../_virtual/index4.js").then((n) => n.i);
        return { default: NoSleep2 };
      }, true ? __vite__mapDeps([0,1,2,3]) : void 0, import.meta.url);
      if (gesture.signal.aborted) return;
      class ScreenAwake extends NoSleep {
        async enable() {
          try {
            await super.enable();
          } catch (error) {
            console.warn("无法保持屏幕常亮", error);
          }
        }
      }
      window.noSleep = new ScreenAwake();
    }
    document.addEventListener(touchscreen ? "touchend" : "click", () => window.noSleep.enable(), {
      once: true,
      signal: gesture.signal
    });
  } catch (error) {
    console.warn("无法初始化屏幕常亮", error);
  }
}
export {
  setKeepAwake
};
