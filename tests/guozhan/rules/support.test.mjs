import { seat } from "./ai14.test.mjs";

const sha = "sha:club:6", dodge = "shan:diamond:7";
const enemy = seat("wei", "zhangliao", "xuzhu", { hp: 3 });
export const scenarios = [];
for (const skill of ["rende", "chiyuan"]) {
	const gift = skill === "rende";
	const giver = gift
		? seat("shu", "liubei", "weiyan", { hand: [sha, sha, sha, sha], maxHp: 3 })
		: seat("wu", "bq_handang", "lvmeng", { hand: [dodge, dodge, dodge], maxHp: 3 });
	const next = gift ? seat("shu", "zhangfei", "huangzhong") : seat("wu", "ganning", "sunjian");
	const last = gift ? seat("shu", "zhaoyun", "pangtong") : seat("wu", "zhouyu", "luxun");
	for (const kind of ["ready", "legacy", "reverse", "danger"]) {
		scenarios.push({
			name: "CommonSupport " + skill + " " + kind, players: [giver, { ...next, hand: [dodge] },
				enemy, { ...last, hp: kind === "danger" ? 1 : 3 },
				// Keep a second enemy alive so a successful attack chain
				// cannot end the match before the harness can take a snapshot.
				...(gift ? [seat("wei", "caocao", "dianwei", { equip: ["dilu:club:5"] })] : [])],
			bots: "all", seed: 521, decisions: [], inpile: true, commanders: false,
			deck: [sha, dodge, dodge, dodge, dodge, dodge],
			action: { type: "supportDecision", player: 1, probeIndex: { skill, kind } }, expect: { main: giver.main },
		});
	}
}

for (const kind of ["limit", "skip", "limitLegacy"]) {
	const base = scenarios[0];
	const giver = { ...base.players[0], hand: [sha, sha], hp: 2, maxHp: 2 };
	scenarios.push({ ...base, name: "CommonSupport overflow " + kind,
		players: [giver, ...base.players.slice(1)],
		action: { ...base.action, probeIndex: { skill: "rende", kind } } });
}

export async function verify({ skill, kind }) {
	const { game, get, lib, _status } = await import("noname");
	const [giver, next, enemy, last] = game.players;
	const legacy = kind === "legacy" || kind === "limitLegacy";
	if (legacy && !window.scenario?.commonProbe) get.guozhanStrategyEnabled = (_, key) => key !== "AI-SUPPORT";
	const limit = ["limit", "limitLegacy", "skip"].includes(kind);
	if (limit) {
		lib.skill.support_test_limit = { mod: { maxHandcard: (_p, n) => n - 1 } };
		giver.addSkill("support_test_limit");
		if (kind === "skip") giver.skipList.push("phaseDiscard");
	}
	await (kind === "reverse" ? next : last).turnOver();
	let observed = false;
	get.guozhanRecordSupport = (actor, target, data) => {
		if (actor === giver && target === next && Number.isFinite(data.value)) observed = true;
	};
	await giver.phaseUse();
	const active = kind === "ready" || kind === "limit";
	const state = () => ({
		giver: giver.countCards("h"), next: next.countCards("h"), last: last.countCards("h"),
		used: giver.getHistory("useSkill").map(e => e.skill), hp: enemy.hp,
	});
	if ((legacy && observed) || (active && !observed)) throw Error(JSON.stringify({ ...state(), observed }));
	if (limit && !active) {
		if (giver.countCards("h") !== 2) throw Error(JSON.stringify(state()));
		return;
	}
	if ((next.countCards("h") > 1) !== active || (last.countCards("h") > 0) === active
		|| (skill === "chiyuan" && !giver.awakenedSkills.includes("gz_bq_chiyuan"))) throw Error(JSON.stringify(state()));
	if (active) {
		_status.currentPhase = next;
		await next.phaseUse();
		if (enemy.hp >= 3 || !next.getHistory("useCard").some(e => e.card.name === "sha")) throw Error(JSON.stringify(state()));
	}
}
