// Local seat indices only. Rebuild after every event, never retain a seat
// or a commitment across a response, reveal, change of range or death.
export function intent(field, index, { lethal, win, stance, defense } = {}, target) {
	const self = field.units[index];
	if (!self?.group) return;
	const foes = field.units.filter(u => u.group && u.group !== self.group);
	const incoming = foes.filter(u => u.burst && u.reach.includes(self.group))
		.sort((a,b) => b.burst - a.burst || a.order - b.order);
	const threat = incoming[0] ?? foes.filter(u => u.group === field.primary)
		.sort((a,b) => b.pressure - a.pressure)[0];
	if (!threat) return;
	const partner = foes.find(u => u.group !== field.primary && u.burst && u.reach.includes(field.primary)
		&& !(u.burst >= self.life && u.reach.includes(self.group)));
	const mode = win || lethal && !defense && stance !== "protect" ? "harvest"
		: stance === "survive" || incoming[0]?.burst >= self.life ? "survive"
		: stance === "wait" ? "wait" : stance === "protect" ? "cooperate"
		: field.sides.length > 2 ? "balance" : "focus";
	return { mode, threat: threat.index, primary: field.primary, partner: partner?.index,
		target: mode === "harvest" ? target : threat.index,
		keep: mode === "survive" ? ["shan","tao","jiu"] : mode === "wait" ? ["sha"] : ["tao"],
		reason: incoming.length ? "reachable-attack" : "camp-pressure",
		expires: "next-decision" };
}
