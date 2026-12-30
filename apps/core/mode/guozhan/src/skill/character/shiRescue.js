import { isAlly } from "../../ai/queries.js";
import { game, get, _status } from "noname";

import { responseView, visibleSkill } from "../../ai/knowledge/index.js";
export { visibleSkill };

export function publicRevival(viewer, target) {
	return (visibleSkill(viewer, target, "gz_niepan") && !target.storage.gz_niepan && !target.awakenedSkills.includes("gz_niepan"))
		|| visibleSkill(viewer, target, "gz_buqu") || (visibleSkill(viewer, target, "gz_han_xinji") && target.maxHp > 1);
}

// 求桃从当前回合角色开始，成功使用后同一人仍可继续救援。跨到回合末时重算整圈。
export function rescueEstimate(viewer, target, save) {
	const view = responseView(viewer);
	let total = 0;
	let passed = !!save;
	const order = game.filterPlayer().sortBySeat(_status.currentPhase || save?._trigger?.source || target);
	for (const helper of order) {
		if (helper === save?.player) passed = false;
		if (helper !== target && (helper.isUnseen() || helper.identity === "unknown" || !isAlly(helper, target))) continue;
		if (!passed) total += view.estimate(helper, "tao", { dying: target })?.expected ?? 0;
	}
	return total;
}
