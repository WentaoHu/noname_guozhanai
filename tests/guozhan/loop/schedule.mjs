// Each feature gets exactly one scheduled block. Rejection does not cause a
// retry with a different weight on a fresh screen. No score selects the order.
export const blocks = [
	["burst", "refill", "tempo", "pressure", "volume", "repeat"],
	["medicine", "weapon", "armor", "stealDraw", "stealWine", "volley"],
	["dodge", "wine", "finish", "exposed", "vine", "wound"],
	["duelAnswer", "duelKill", "duelBurst", "duelDraw", "duelWine"],
	["armed", "flurry", "awake", "disrupt", "drunk", "lock", "counterplay", "reserve", "urgent", "full", "opening"],
];
