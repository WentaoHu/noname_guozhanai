import { game, lib, ui, _status } from "noname";
import { setup } from "./game.mjs";

export async function runScenario(event) {
	const seats = [
		["caocao", "xiahoudun", "guanshi"],
		["liubei", "zhaoyun", "bagua"],
		["sunce", "zhouyu", "yuxi"],
		["lvbu", "huatuo", "qinglong"],
		["guanyu", "machao", "zhangba"],
		["zhangfei", "huangzhong", "zhuge"],
		["sunquan", "ganning", "zhuque"],
		["simayi", "zhangliao", "gz_han_chixiao"],
	];
	const players = seats.map(([main, vice, card], index) => ({
		main: "gz_" + main,
		vice: "gz_" + vice,
		hidden: ["vice"],
		equip: [card + ":diamond:5"],
		hand: index ? ["shan:diamond:3"] : ["sha:spade:7", "tao:heart:6", "tao:heart:10"],
	}));
	await setup(event, { players, commanders: false, deck: Array(100).fill("sha:club:8") });
	lib.config.animation = true;
	_status.gameStarted = true;
	_status.currentPhase = game.me;
	ui.updatex();
	window.effectsReady = true;
	await new Promise(() => {});
}
