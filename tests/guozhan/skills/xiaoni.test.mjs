const key = "gz_qun_xiaoni";
const seat = (main, vice, identity, overrides = {}) => ({
	main: "gz_" + main, vice: "gz_" + vice, identity, hp: 4, maxHp: 4, shown: 1, ...overrides,
});
const zhanghe = overrides => seat("zhanghe", "xuhuang", "wei", overrides);
const hansui = seat("hansui", "tianfeng", "qun");
const others = [
	seat("liubei", "guanyu", "shu"),
	seat("zhangfei", "zhaoyun", "shu"),
	seat("ganning", "huanggai", "wu"),
	seat("sunquan", "daqiao", "wu"),
	seat("han_huangfusong", "han_caiyong", "han"),
	seat("dianwei", "xuzhu", "wei"),
];
const hiddenRivals = hand => others.map(player => ({
	...player, identity: "unknown", hidden: ["main", "vice"], shown: 0, hand,
}));

function scene(name, players, used, expectSeats) {
	return {
		name: "骁逆 AI " + name, seed: 409, hanjin: true, commanders: false, bots: "all",
		players, deck: ["shan:club", "tao:heart", "sha:diamond", "jiu:spade", "shan:diamond", "sha:club"],
		action: { type: "phaseUse", player: 2 }, decisions: [],
		expect: { awakened: used ? [key] : [] }, expectPlayer: 2, expectSeats,
	};
}

export const scenarios = [
	scene("首轮只有满血一号位张郃明置，二号位韩遂保留限定技", [
		zhanghe(), hansui, ...hiddenRivals(["sha:spade"]),
	], false, { 1: { hp: 4 }, 3: { hp: 4, hidden: ["main", "vice"] } }),
	scene("首轮的暗置角色换成相同数量的未知防御牌，仍保留限定技", [
		zhanghe(), hansui, ...hiddenRivals(["shan:heart"]),
	], false, { 1: { hp: 4 }, 3: { hp: 4, hidden: ["main", "vice"] } }),
	scene("七名明置对手均可打，二号位韩遂一次覆盖全桌", [
		zhanghe(), hansui, ...others,
	], true, { 1: { hp: 3 }, 3: { hp: 3 }, 4: { hp: 3 }, 5: { hp: 3 }, 6: { hp: 3 }, 7: { hp: 3 }, 8: { hp: 3 } }),
	scene("藤甲能挡下杀也纳入范围，结算后拆掉两件装备", [
		zhanghe(), hansui, ...others.map((player, index) => index === 2 ? { ...player, equip: ["tengjia:club", "chitu:heart"] } : player),
	], true, { 1: { hp: 3 }, 3: { hp: 3 }, 4: { hp: 3 }, 5: { hp: 4, equip: [] }, 6: { hp: 3 }, 7: { hp: 3 }, 8: { hp: 3 } }),
	{
		...scene("残局唯一目标确定能斩杀时允许单放，群友不受伤", [
			zhanghe({ hp: 1 }), hansui, seat("re_yuanshao", "yanwen", "qun"),
		], true, { 1: { inGame: false }, 3: { hp: 4 } }),
		action: { type: "xiaoniEndgame", player: 2 },
	},
];

export async function verifyEndgame(actor) {
	const { game } = await import("noname");
	const over = game.over;
	let ended = false;
	// 保留真实的濒死、阵亡和胜负判定，跳过会停住测试事件队列的结算界面。
	game.over = () => { ended = true; };
	try {
		await actor.phaseUse();
		if (!ended) throw Error("骁逆应结束残局");
	} finally {
		game.over = over;
	}
}
