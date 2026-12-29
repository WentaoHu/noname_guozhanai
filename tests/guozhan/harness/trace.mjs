import { lib, game } from "noname";
import { scriptDecision } from "./decisions.mjs";

export function observe(decisions, trace, bots = false) {
	const started = new WeakSet();
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		// 子事件出栈时会再次公告父事件。
		if (!event || started.has(event) || window.report) return;
		started.add(event);
		const player = game.players.indexOf(event.player) + 1;
		trace.push({ event: event.name, player, skill: event.skill, trigger: event.triggername, junling: event.junling });
		if (trace.length > 1000) {
			window.report = { error: "超过 1000 个事件，可能循环触发" };
			event.setContent(async () => { throw Error("事件循环超限"); });
		} else if (bots === "all" || (bots && event.player !== game.me)) {
			// 机器人座位由引擎处理选择，保留事件记录与循环检查。
			return;
		} else if (event.name === "discardPlayerCard" && decisions[0]?.type === event.name) {
			// 只指定弃置选择。确认时留给引擎执行装备离区和失牌触发。
			const answer = decisions.shift();
			const skill = event.getParent("trigger")?.skill;
			if (answer.skill !== skill || answer.player !== player || event.forced) throw Error("不匹配的可选弃牌");
			if (answer.result === false) event.setContent(async current => { current.result = { bool: false }; });
			else if (answer.result == null) event.setContent(async () => {});
			else {
				const card = event.target.getCards(event.position)[answer.result];
				if (!card || !event.filterButton({ link: card }, event.player)) throw Error("不可弃置该牌");
				event.directresult = [card];
			}
		} else if (event.name.startsWith("choose")) {
			scriptDecision(event, player, decisions, trace);
		}
	});
}
