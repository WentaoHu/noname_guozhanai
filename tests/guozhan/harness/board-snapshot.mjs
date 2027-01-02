import { _status, game, lib, ui } from "noname";
import { setup } from "./game.mjs";

export async function runScenario(event) {
	await setup(event, {
		players: [
			{ main: "gz_guanyu", vice: "gz_zhangfei", hp: 1, hand: ["shan:diamond:2"], hidden: ["vice"] },
			{ main: "gz_simayi", vice: "gz_zhenji", hand: ["lebu:spade:6"], equip: ["bagua:club:2"] },
		],
		deck: ["sha:heart:8"],
	});
	const [human, bot] = game.players;
	_status.currentPhase = bot;
	_status.gameStarted = true;
	lib.config.touchscreen = true;
	ui.pause.show();
	await bot.phaseUse();
	for (let index = 1; index <= 65; index++) game.log(`快照测试日志 ${index}`);
	_status.auto = true;
	ui.arena.classList.add("auto");
	window.queuePausedLog = () => {
		const next = new lib.element.GameEvent("snapshotTestLog", false);
		next.setContent(async () => game.log("恢复后才写入的测试日志"));
		void game.loop(next);
	};
	window.openPause = (flags = {}) => {
		Object.assign(_status, { connectMode: false, video: false, ...flags.status });
		Object.assign(game, { online: false, observe: false, ...flags.game });
		game.showHistory();
		ui.click.pause();
	};
	window.closePause = () => ui.click.resume.call(document.querySelector(".pausedbg"), new Event("click"));
	window.snapshotReady = { human: human.playerid, bot: bot.playerid };
}
