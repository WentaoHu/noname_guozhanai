const hero = (identity, main, vice, extra = {}) => ({ identity, main, vice, shown: 1, hp: 4, maxHp: 4, ...extra });
const liubian = "gz_han_liubian", zhangrang = "gz_han_zhangrang";
const shiyuan = "gz_han_shiyuan", shangshi = "gz_hanjin_jin_shangshi", ejue = "gz_hanjin_jin_ejue";
const wei = hero("wei", "gz_caocao", "gz_zhangliao");
const shu = hero("shu", "gz_huangzhong", "gz_zhangfei");
const wu = hero("wu", "gz_lvmeng", "gz_sunquan");
const jin = hero("jin", "gz_hanjin_jin_zhangchunhua", "gz_hanjin_jin_shibao", { hp: 2 });
const shan = "shan:diamond", sha = "sha:spade", lion = "baiyin:club";

function scene(name, owner, target, action, expect, targetState) {
	return {
		name: "SKILL-02 第三批 " + name, seed: 523, hanjin: true, inpile: true, commanders: false,
		bots: "all", decisions: [], players: [owner, target, shu, wu], deck: [shan, sha, "wugu:heart", "tiesuo:club"],
		action: { player: 1, ...action }, expect, expectSeats: { 2: targetState },
	};
}

export const scenarios = [
	scene("滔乱 收红牌后暗置副位张让，保持侍怨并重开滔乱",
		hero("han", liubian, zhangrang), { ...wei, hand: [shan] }, { type: "skill02Taoluan" },
		{ hand: [shan], hidden: ["vice"], hasSkills: { [shiyuan]: true } }, { hand: [] }),
	scene("滔乱 只收到黑牌时保持双明",
		hero("han", liubian, zhangrang), { ...wei, hand: [sha] }, { type: "skill02Taoluan" },
		{ hand: [sha], hidden: [], hasSkills: { [shiyuan]: true } }, { hand: [] }),
	scene("扼绝 白银狮子限制伤害时拒绝牺牲伤逝",
		jin, { ...wei, hp: 2, equip: [lion] }, { type: "damage", target: 2 },
		{ hasSkills: { [shangshi]: true }, skills: { [ejue]: 0 } }, { hp: 1, equip: [lion] }),
	scene("扼绝 青釭剑无视白银狮子时增伤击杀",
		{ ...jin, hand: [sha], equip: ["qinggang:spade"] }, { ...wei, hp: 2, equip: [lion] },
		{ type: "useCard", target: 2, card: "sha" }, { hasSkills: { [shangshi]: false }, skills: { [ejue]: 1 } }, { inGame: false }),
];

export async function finishTaoluan() {
	const { game, lib, _status } = await import("noname");
	const [owner, target] = game.players;
	const red = target.getCards("h")[0].suit === "diamond";
	const skill = lib.skill.gz_han_taoluan;
	const window = { filterCard: card => card.name === "sha" && owner.hasUseTarget(card) };
	if (skill.filter(window, owner)) throw Error("双明时不应有滔乱入口");
	// 固定前一次滔乱已经指定的目标，交牌、暗置和合法窗口均走真实技能。
	owner.addTempSkill("gz_han_taoluan_used", { global: "phaseAfter" });
	owner.markAuto("gz_han_taoluan_used", [target]);
	await _status.event.trigger("phaseEnd");
	if (skill.filter(window, owner) !== red) throw Error("暗置后滔乱的合法入口不符");
}
