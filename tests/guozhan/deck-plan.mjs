// The mixed PR smoke test is unseeded. Never fold an experiment or a
// paired leg into this queue. Keep the original per-group game counts.
export function planDecks(values, count, experiment) {
	const withoutAdaptation = Number(values["no-adaptation-games"] ?? 0);
	if (values["no-adaptation-games"] !== undefined && (
		values.deck !== "hanjin" || values["no-adaptation"] || experiment ||
		!Number.isSafeInteger(withoutAdaptation) || withoutAdaptation < 1 || withoutAdaptation >= count
	)) throw Error("--no-adaptation-games 仅用于汉晋混合测试，关闭应变的局数须大于 0 且小于总局数");
	const shibeiGames = Number(values["shibei-games"] ?? 0);
	if (values["shibei-games"] !== undefined && (
		values.deck !== "hanjin" || experiment || values["no-adaptation"] ||
		!Number.isSafeInteger(shibeiGames) || shibeiGames < 1 || shibeiGames + withoutAdaptation >= count
	)) throw Error("--shibei-games requires a mixed Hanjin batch without AI experiments");
	return {
		withoutAdaptation,
		shibeiGames,
		at(index) {
			const deck = index > count - shibeiGames ? "hanjin_shibei" : values.deck;
			const adaptation = !values["no-adaptation"] && index <= count - shibeiGames - withoutAdaptation;
			return { deck, adaptation };
		},
	};
}
