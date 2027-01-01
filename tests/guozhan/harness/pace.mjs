import { game, lib, _status, ui } from "noname";
import { setup } from "./game.mjs";
import { seat, deck } from "../rules/ai14.test.mjs";
import { createCard } from "./cards.mjs";

export async function runScenario(event) {
	try {
		const players = [
			seat("wu", "sunjian", "lvmeng", { hand: ["shan:heart:8", "sha:diamond:4"] }),
			seat("wei", "zhangliao", "xuzhu", { hand: ["shan:heart:2"] }),
			seat("shu", "zhangfei", "guanyu", { hand: ["sha:spade:7", "sha:club:4", "sha:club:5", "wanjian:heart:1"] }),
			seat("wei", "zhanghe", "yuejin"),
			seat("shu", "liubei", "weiyan", { hand: ["shan:diamond:6", "sha:club:3"], hidden: ["vice"] }),
			seat("wu", "sunquan", "daqiao"),
			seat("shu", "wangping", "shibing1shu"),
			seat("wei", "caopi", "dianwei"),
		];
		await setup(event, { players, deck, commanders: false });
		_status.auto = true;
		const [, first, actor, other, ally, , saved] = game.players;
		_status.currentPhase = actor;
		const timing = [], updates = [];
		// Real display fixture only. Ordinary harness runs must retain the override.
		if (window.showPace) window.__guozhanInstant = false;
		const { pace } = await import("/mode/guozhan/src/actions.js");
		const { receive, settle } = pace;
		const pauses = [];
		pace.receive = (data, source, target) => {
			updates.push({ ...data, at: Math.round(performance.now()), target: target?.getSeatNum() });
			receive(data, source, target);
		};
		pace.settle = event => {
			const wait = settle(event);
			if (wait) pauses.push(event.name);
			return wait;
		};
		const play = async (name, run) => {
			const start = performance.now();
			await run();
			timing.push([name, Math.round(performance.now() - start)]);
		};
		window.ready = true;
		await new Promise(resolve => { window.go = resolve; });
		for (const target of [first, first, other]) {
			await play("sha", () => actor.useCard(actor.getCards("h", "sha")[0], target));
		}
		await play("wanjian", () => actor.useCard(actor.getCards("h", "wanjian")[0], game.players.filter(p => p !== actor)));
		await play("reveal", () => ally.showCharacter(1, undefined, true));
		await play("rende", () => ally.useSkill("gz_rende", ally.getCards("h"), [actor]));
		saved.guozhanSeatOwner = "human";
		saved.awakenSkill("gz_hj_jianglue");
		ally.directgain([createCard("tao:heart:4")]);
		_status.currentPhase = other;
		await play("rescue", () => saved.damage(other, saved.hp));
		saved.directgain([createCard("tao:heart:6")]);
		_status.currentPhase = saved;
		await play("phase", () => saved.phaseUse());
		await ally.link(true);
		await game.players[5].link(true);
		const fire = createCard("sha:heart:4:fire");
		other.directgain([fire]);
		_status.currentPhase = other;
		await play("chain", () => other.useCard(fire, ally));
		window.report = {
			timing, updates, pauses, instant: window.__guozhanInstant, setting: lib.config.ai_play_delay,
			hp: game.players.map(p => p.hp), uses: game.players.map(p => p.getHistory("useCard").map(e => e.card.name)),
			saved: saved.hp, board: ui.window.className,
		};
	} catch (error) {
		window.report = { error: error.stack };
	}
}
