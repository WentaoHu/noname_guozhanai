let pendingGesture;

export async function setKeepAwake(enabled, touchscreen) {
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
			const { default: NoSleep } = await import("nosleep.js");
			if (gesture.signal.aborted) return;
			// NoSleep 在切回前台和切换全屏时也会自行调用 enable。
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
			signal: gesture.signal,
		});
	} catch (error) {
		console.warn("无法初始化屏幕常亮", error);
	}
}
