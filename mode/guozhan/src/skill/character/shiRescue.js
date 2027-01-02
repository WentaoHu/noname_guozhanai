import { isAlly, rescueOrder } from "../../ai/queries.js";
import { responseView, visibleSkill } from "../../ai/knowledge/index.js";
export { visibleSkill };

export function publicRevival(viewer, target) {
	return (visibleSkill(viewer, target, "gz_niepan") && !target.storage.gz_niepan && !target.awakenedSkills.includes("gz_niepan"))
		|| visibleSkill(viewer, target, "gz_buqu") || (visibleSkill(viewer, target, "gz_han_xinji") && target.maxHp > 1);
}

// 求桃从当前回合角色开始，成功使用后同一人仍可继续救援。跨到回合末时重算整圈。
export function rescueEstimate(viewer, target, save) {
	if (save && !save.player) return 0;
	const view = responseView(viewer);
	let total = 0;
	const order = rescueOrder(target, save?._trigger?.source, save?.player);
	for (const helper of order) {
		if (helper !== target && (helper.isUnseen() || helper.identity === "unknown" || !isAlly(helper, target))) continue;
		const estimate = view.estimate(helper, "tao", { dying: target });
		if (!estimate) continue;
		total += estimate.expected;
		// 保留旧策略对久留暗牌的警惕。只提高救援风险，不改变持有概率或确定张数。
		const { h, ready, quietTurns } = estimate.evidence;
		if (h && !ready && quietTurns >= 3 && estimate.pLegal > 0 && estimate.pLegal < 1) {
			total += Math.min(0.12, 1 - estimate.pLegal);
		}
	}
	return total;
}
