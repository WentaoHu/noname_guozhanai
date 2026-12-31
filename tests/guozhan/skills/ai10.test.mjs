const sha = "sha:spade:7", other = "sha:club:8";
const wei = { main: "gz_xuzhu", vice: "gz_zhangliao", identity: "wei", shown: 1, hp: 4 };
const next = { ...wei, main: "gz_dianwei", vice: "gz_caoren" };
const last = { ...wei, main: "gz_caocao", vice: "gz_xiahouyuan", equip: ["zhuge:club:1"] };
const base = { bots: "all", seed: 521, decisions: [], deck: Array(12).fill("shan:diamond:8"), commanders: false };
const li = { main: "gz_bq_lixiu", vice: "gz_bq_mengguan", identity: "jin", shown: 1, hp: 4,
	hand: [sha], equip: ["qinglong:spade:5", "dilu:club:5"] };
const lu = { main: "gz_lukang", vice: "gz_lvmeng", identity: "wu", shown: 1, hp: 3,
	skills: ["gz_hj_jueyan_bonus"], marks: { gz_hj_jueyan_bonus: 3 }, initialRange: true };
const du = { main: "gz_hj_duyu", vice: "gz_hj_malong", identity: "jin", shown: 1, hp: 3 };
export const scenarios = [
	{ ...base, name: "AI-10 李秀誓众 追加异数不破坏摸牌", hanjin: true, players: [li, wei, next, last],
		action: { type: "useCard", player: 1, card: "sha", target: 2 },
		expect: { handNames: ["shan", "shan"], skills: { gz_bq_shizhong: 1 } },
		expectSeats: { 2: { hp: 3 }, 3: { hp: 4 }, 4: { hp: 3 } } },
	{ ...base, name: "AI-10 陆抗决堰 留一点连续出杀", players: [{ ...lu, hand: [sha, other] }, wei],
		action: { type: "sequence", player: 1, plays: [{ type: "phaseDraw" }, { type: "phaseUse" }] },
		expect: { handNames: Array(4).fill("shan"), range: 1 }, expectSeats: { 2: { hp: 2 } } },
	{ ...base, name: "AI-10 陆抗决堰 无杀多摸", players: [lu, wei], action: { type: "phaseDraw", player: 1 },
		expect: { handNames: Array(5).fill("shan") } },
	{ ...base, name: "AI-10 杜预三陈 三类后复原破竹", hanjin: true, players: [{ ...du, hand: [sha] }, { ...wei, hand: ["shan:diamond:8"] }],
		deck: ["shandian:spade:1", "zhuge:club:1", other, ...base.deck],
		action: { type: "cycleProbe", player: 1 },
		expect: { skills: { gz_hj_sanchen: 1 }, useTargets: [["chuqibuyi", 2]] }, expectSeats: { 2: { hp: 3 } } },
	{ ...base, name: "AI-10 杜预三陈 空手敌不能破竹", hanjin: true, players: [{ ...du, hand: [sha] }, wei],
		deck: ["shandian:spade:1", "zhuge:club:1", other, ...base.deck],
		action: { type: "phaseUse", player: 1 },
		expect: { skills: { gz_hj_sanchen: 1 }, handNames: ["shan"], useTargets: [["sha", 2]] }, expectSeats: { 2: { hp: 3 } } },
	{ ...base, name: "AI-10 陆抗决堰 只买一点距离", players: [{ ...lu, hand: [sha] }, { ...wei, equip: ["dilu:club:5"] }],
		action: { type: "sequence", player: 1, plays: [{ type: "phaseDraw" }, { type: "phaseUse" }] },
		expect: { handNames: Array(4).fill("shan"), range: 2 }, expectSeats: { 2: { hp: 3 } } },
];

// Observe the gap between the two real skill resolutions, before the
// phaseUseAfter cleanup removes the extra use.
export async function cycleProbe(actor) {
	const { game, lib } = await import("noname");
	await game.players[1].showHandcards();
	let restored = false;
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (event?.name === "chooseToUse" && event.player === actor && actor.storage.gz_hj_pozhu_x === 1 &&
			actor.getStat("skill").gz_hj_sanchen === 0 && actor.getStorage("gz_hj_sanchen_used").includes(actor)) restored = true;
	});
	await actor.phaseUse();
	if (!restored || actor.storage.gz_hj_pozhu_x) throw Error("三陈复原或破竹清理异常");
}
