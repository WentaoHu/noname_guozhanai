import { lib, game } from "noname";
import { scriptDecision } from "./decisions.mjs";

export function observe(decisions, trace, bots = false) {
	const started = new WeakSet();
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		// 子事件出栈时会再次公告父事件。
		if (!event || started.has(event) || window.report) return;
		started.add(event);
		const player = game.players.indexOf(event.player) + 1;
		trace.push({ event: event.name, player, skill: event.skill, trigger: event.triggername });
		if (trace.length > 1000) {
			window.report = { error: "超过 1000 个事件，可能循环触发" };
			event.setContent(async () => { throw Error("事件循环超限"); });
		} else if (event.name.startsWith("choose") && (!bots || event.player === game.me)) {
			scriptDecision(event, player, decisions, trace);
		}
	});
}
