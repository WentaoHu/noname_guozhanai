const shared = { seed: 521, deck: ["sha:spade", "shan:heart"], decisions: [] };
const main = "gz_caocao";
const vice = "gz_zhangliao";
const soldier = "gz_shibing1wei";
const follower = "gz_shibing_hubao";
const other = { main: "gz_liubei", vice: "gz_guanyu", identity: "shu" };

export const scenarios = [
	...[[soldier, vice, 1], [main, follower, 0]].map(([main, vice, slot]) => ({
		name: "士兵槽：禁止移除最后一名武将 " + (slot ? "副将" : "主将"),
		...shared,
		players: [{ main, vice, identity: "wei" }, other],
		action: { type: "removeCharacter", player: 1, slots: [slot] },
		expect: { main, vice },
	})),
	...["rejectSwap", "transCharacter"].map(type => ({
		name: "士兵槽：跨角色交换保留最后一名武将 " + type,
		...shared,
		players: [{ main, vice: soldier, identity: "wei" }, { main: follower, vice, identity: "wei" }, other],
		action: { type, player: 1, target: 2, slots: [0, 0] },
		expect: { main, vice: soldier },
	})),
	{
		name: "士兵槽：移除主将并招募并州骑后，禁止再移除张辽",
		...shared,
		players: [{ main, vice, identity: "wei" }, other],
		action: { type: "sequence", player: 1, plays: [
			{ type: "removeCharacter", slots: [0] },
			{ type: "removeCharacter", slots: [1] },
		] },
		expect: { main: "gz_shibing_bingzhou", vice },
	},
];
