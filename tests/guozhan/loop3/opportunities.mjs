// A handoff may describe missing evidence. It never manufactures a call,
// a legal window or an action to fill a reserved slot.
export function classify(record) {
	if (record.error) return "execution-failure";
	if (record.expectedInput !== record.input) return "input-drift";
	if (record.legal === false) return "no-opportunity";
	if (!record.calls || !record.consumer || !record.input || !record.evidence ||
		record.legal !== true || !record.settlement || record.forced ||
		typeof record.accepted !== "boolean" || !["pass","error"].includes(record.verdict)) return "unresolved";
	return record.accepted ? "used" : "held";
}

export function summarizeOpportunities(records) {
	const groups = {};
	for (const r of records) {
		const key = JSON.stringify([r.deck,r.alive,r.observer,r.consumer]);
		const group = groups[key] ??= { groups:new Set(),opportunities:0,pass:0,statuses:{} };
		const status = classify(r);
		(group.statuses[status] ??= []).push(r.id);
		if (["held","used"].includes(status)) {
			group.opportunities++;
			group.pass += Number(r.verdict === "pass");
			group.groups.add(r.family);
		}
	}
	return Object.fromEntries(Object.entries(groups).map(([k,g]) => [k,{ ...g,groups:g.groups.size }]));
}

export function variantRecords(rows,project,digest) {
	return rows.map(({ id,family,calls,visible,verdict,rows:[r] }) => ({
		id,family,calls,deck:"normal",alive:visible.board.length,observer:visible.seat,
		consumer:r.skill,expectedInput:digest(visible),input:digest(project(r)),
		evidence:"yongjin.json#"+id,legal:r.legal,accepted:r.accepted,forced:r.forced,
		settlement:r.after,verdict:verdict.status,
	}));
}
