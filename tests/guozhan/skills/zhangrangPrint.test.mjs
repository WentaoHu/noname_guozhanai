import { deck, seat } from "../rules/ai14.test.mjs";

const attacker = seat("qun", "yuanshu", "lvbu", { hand: ["sha:club:5:thunder"] });
const commander = seat("han", "han_fuwan", "han_hejin");
const partner = seat("han", "han_liuhong", "han_wangyun", { hand: ["sha:spade:7"] });
const other = seat("shu", "weiyan", "huangzhong");

export const scenarios = [
	["张让为副将，保留刘虞", false, other, true],
	["张让为主将，保留刘虞", true, other, true],
	["明置刘宏可在后续回合配合暗置，保留张让", false, partner, false],
	["刘宏仍暗置，保留刘虞", false, { ...partner, hidden: ["main"] }, true],
].map(([name, main, ally, removeZhangrang]) => {
	const defender = seat("han", main ? "han_zhangrang" : "han_liuyu", main ? "han_liuyu" : "han_zhangrang", {
		hp: 1, hand: ["shan:diamond:6"],
	});
	const recruit = "gz_shibing_mushun";
	const removeMain = main === removeZhangrang;
	return {
		name: "统领印闪 张让 " + name,
		players: [attacker, defender, commander, ally],
		bots: "all", seed: 521, decisions: [], commanders: true, deck,
		action: { type: "useCard", player: 1, card: "sha", target: 2 },
		expectPlayer: 2,
		expect: {
			main: removeMain ? recruit : defender.main,
			vice: removeMain ? defender.vice : recruit,
			hp: 1, inGame: true, hand: [], useTargets: [["shan"], ["shan"]],
			hasSkills: { gz_han_anjing: removeZhangrang },
		},
	};
});
