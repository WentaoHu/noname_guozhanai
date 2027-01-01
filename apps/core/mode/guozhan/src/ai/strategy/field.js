import { get } from "noname";
import { visibleSkill } from "../knowledge/index.js";

// Called only from action evaluation. Keep range queries out of rawAttitude.
// Use primitive side keys so a wild player's DOM object never enters traces.
export function forces(viewer, rows) {
	const seats = [...rows.keys()];
	const side = row => typeof row.side === "object" && row.side ? "ye@" + seats.indexOf(row.side) : row.side;
	return seats.map((p, index) => {
		const row = rows.get(p);
		const group = side(row);
		const order = row.tempo ? 1.5 - row.tempo : null;
		const known = p.getKnownCards(viewer);
		const has = key => visibleSkill(viewer, p, key);
		const red = has("gz_wusheng");
		const attacks = known.filter(c => c.name === "sha" || red && get.color(c, false) === "red").length;
		const repeat = !!p.getEquip("zhuge") || has("gz_paoxiao");
		const reach = new Set();
		if (group && row.tempo) {
			for (const [other, r] of rows) {
				const enemy = side(r);
				if (enemy && enemy !== group && !reach.has(enemy) && p.inRange(other)) reach.add(enemy);
			}
		}
		const reserve = has("gz_niepan") && !p.storage.gz_niepan && !p.awakenedSkills.includes("gz_niepan");
		const saves = known.filter(c => c.name === "tao").length;
		const armor = !!p.getEquip(2);
		const stock = 3 + 0.65 * row.life + 0.55 * row.cards + Number(armor) + saves + 2 * Number(reserve);
		const burst = reach.size ? Math.min(repeat ? 3 : 1, attacks) : 0;
		const pressure = row.tempo + burst * (3 + row.tempo);
		return { index, group, order, life: row.life, cards: row.cards, armor, saves, reserve,
			unknown: p.countCards("h") - known.length, reach: [...reach], burst, stock, pressure };
	});
}

// Hold, deny one action, or remove one seat. Keep the unknown responders
// explicit. These are relative strengths, not probabilities of winning.
export function forecast(units, self, victim) {
	const camps = new Map();
	let unknown = 0;
	for (const u of units) {
		if (!u.group) { unknown++; continue; }
		const camp = camps.get(u.group) ?? { side: u.group, size: 0, stock: 0, pressure: 0 };
		camp.size++;
		camp.stock += u.stock;
		camp.pressure += u.pressure;
		camps.set(u.group, camp);
	}
	const sides = [...camps.values()].map(c => {
		const hit = c.side === victim.group;
		const hold = c.stock + c.pressure;
		const suppress = hold - (hit ? victim.pressure : 0);
		return { ...c, hold, suppress, remove: suppress - (hit ? victim.stock : 0) };
	});
	const rivals = sides.filter(c => c.side !== self.group).sort((a, b) => b.hold - a.hold);
	const primary = rivals[0]?.side;
	const beneficiary = sides.filter(c => c.side !== victim.group).sort((a, b) => b.remove - a.remove)[0]?.side;
	const priority = rivals.length > 1 && primary === victim.group && victim.burst > 1
		? Math.min(4, victim.pressure / 2, rivals[0].hold - rivals[1].hold) : 0;
	return { primary, beneficiary, sides, unknown, units, priority };
}
