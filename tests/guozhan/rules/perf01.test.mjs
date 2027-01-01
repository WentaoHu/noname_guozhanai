// Expire the planner clock only. Actual targeting, use and damage still
// go through the same engine as the wall-clock AI-10 and AI-18 groups.
import { scenarios as lines } from "./ai10.test.mjs";
import { scenarios as burst } from "./ai18a.test.mjs";
import { scenarios as groups } from "./ai18b.test.mjs";

const [, armor, vine, , linked] = lines;
const finish = burst.find(s => s.name === "AI-18A finish");
const lion = burst.find(s => s.name === "AI-18A lionDamaged");
const spare = groups.find(s => s.name === "AI-18B spare");
const timeout = (name, fixture, extra = {}) => ({
	...fixture, name: "PERF-01 " + name, action: vine.action, plannerClock: "rank-timeout", ...extra,
});
const hit = timeout("留酒收割", finish, {
	expected: [["sha", 2]], expectSeats: { 2: { inGame: false } }, reason: "save-wine",
});
export const scenarios = [
	timeout("保留藤甲加伤", vine, { reason: "fire-bonus" }),
	timeout("普杀先拆藤甲", armor),
	hit,
	timeout("不拆受伤白银狮子", lion, { expected: [["sha", 2]], expectSeats: { 2: { hp: 1 } }, reason: "lion-heal" }),
	timeout("横置队友改普杀", linked),
	timeout("投影中断后只有火杀", linked, {
		players: linked.players.map((p,i) => i ? p : { ...p, hand: p.hand.slice(0,1) }),
		expected: [], expectSeats: { 2: { hp: 4 }, 3: { hp: 1 } }, plannerClock: "projection-timeout",
	}),
	timeout("放弃万箭", spare, { expected: [], expectSeats: { 3: { hp: 1 } }, reason: "hold" }),
	timeout("关闭后先用酒", hit, { legacy: true, expected: [["jiu", 1], ["sha", 2]] }),
	timeout("关闭后先过拆", vine, {
		legacy: true, expected: [["guohe", 2], ["jiu", 1], ["sha", 2]], expectSeats: { 2: { hp: 2 } },
	}),
];
