import { attitudeOf } from "../../ai/queries.js";
import { game, get, lib } from "noname";
import { aidNeed } from "./nuAI.js";

function restorable(target, self) {
	return target.getSkills(null, false, false).filter(skill => {
		const info = lib.skill[skill];
		if (!info) return false;
		if (!self) return info.limited && target.awakenedSkills.includes(skill);
		return info.enable === "phaseUse" && info.usable === 1 && target.getStat("skill")[skill] > 0;
	});
}

export const followerSkills = {
	danyang: {
		trigger: { player: "useCardToPlayered" }, forced: true,
		filter: (e, p) => e.target.hasSkill("gz_bq_danyang") && !p.getStorage("gz_bq_danyang_used").includes(e.target),
		async content(event, trigger, player) {
			player.addTempSkill("gz_bq_danyang_used");
			player.markAuto("gz_bq_danyang_used", [trigger.target]);
			await player.draw();
		},
		subSkill: { used: { charlotte: true, onremove: true } },
	},
	hubao: {
		trigger: { global: "useCardAfter" }, direct: true,
		filter(e, p) {
			return e.card.name === "sha" && e.targets?.length === 1 && e.player.hasSkill("gz_bq_hubao") &&
				game.getGlobalHistory("useCard", u => u.card.name === "sha" && u.targets?.length === 1 && u.player.hasSkill("gz_bq_hubao"))[0] === e &&
				p.canUse("sha", e.targets[0]);
		},
		async content(event, trigger, player) {
			const result = await player.chooseToUse("虎豹骑：对" + get.translation(trigger.targets[0]) + "使用杀并摸一张牌", { name: "sha" })
				.set("targetRequired", true).set("target", trigger.targets[0])
				.set("filterTarget", (card, p, t) => t === get.event().target && lib.filter.filterTarget(card, p, t)).forResult();
			if (result.bool) await player.draw();
		},
	},
	jiefan: {
		enable: "phaseUse", limited: true, skillAnimation: true,
		selectCard: 2, filterCard: () => true, position: "he", filterTarget: () => true,
		check(c) {
			const player = get.player();
			if (player.hp <= 2 && ["tao", "jiu"].includes(get.name(c, player))) return 0;
			return 7 - get.value(c, player);
		},
		async content(event, trigger, player) {
			player.awakenSkill("gz_bq_jiefan");
			const target = event.target;
			await target.recover();
			const choices = restorable(target, target === player);
			if (!choices.length) return;
			const index = choices.length === 1 ? 0 : await player.chooseControl(choices.map(key => get.translation(key))).set("prompt", "复原一个技能").forResult("index");
			const key = choices[index];
			if (target === player) delete player.getStat("skill")[key];
			else target.restoreSkill(key);
		},
		ai: {
			order: 5,
			result: {
				target(player, target) {
					const need = aidNeed(player, target);
					if (!need) return 0;
					const restores = restorable(target, target === player);
					const recover = target.isDamaged() && get.recoverEffect(target, player, player) > 0;
					return (recover ? need : 0) + (restores.length ? 5 : 0);
				},
			},
		},
	},
	xianzhen: {
		scoreCard(c) {
			const player = get.player(), { target, amount, attack } = get.event();
			if (attitudeOf(player, target) >= 0 || amount >= target.hp) return 0;
			const lethal = amount + 1 >= target.hp;
			if (get.name(c, player) === "tao" && (!lethal || player.hp <= 2)) return 0;
			if (get.name(c, player) === "jiu" && player.hp <= 1) return 0;
			const lion = target.getEquip(2)?.name === "baiyin" && !player.hasSkillTag("unequip", false, { name: "sha", card: attack, target });
			if (lion && amount >= 1) return 0;
			return (lethal ? 9 : 4.5) - get.value(c, player);
		},
		trigger: { source: "damageBegin1" }, direct: true,
		filter: (e, p) => e.card?.name === "sha" && e.notLink() && p.countCards("he", campCost),
		async content(event, trigger, player) {
			const { bool } = await player.chooseToDiscard("he", get.prompt2("gz_bq_xianzhen"), campCost)
				.set("attack", trigger.card).set("amount", trigger.num).set("target", trigger.player)
				.set("ai", c => lib.skill.gz_bq_xianzhen.scoreCard(c)).forResult();
			if (!bool) return;
			player.logSkill("gz_bq_xianzhen", trigger.player);
			trigger.num++;
		},
	},
	suwei: {
		trigger: { global: "phaseEnd" },
		filter: (e, p) => e.player !== p && !p.sameIdentityAs(e.player) && p.hasHistory("useCard") && p.canUse("sha", e.player),
		check: (e, p) => get.attitude(p, e.player) < 0,
		async content(event, trigger, player) {
			const count = player.getHistory("useCard").length;
			const colors = new Set();
			for (let i = 0; i < count && player.isIn(); i++) {
				const result = await player.judge().forResult();
				if (["red", "black"].includes(result.color)) colors.add(result.color);
			}
			for (let i = 0; i < colors.size; i++) {
				if (player.canUse("sha", trigger.player, false)) await player.useCard({ name: "sha", isCard: true }, trigger.player, false);
			}
		},
	},
};

function campCost(card) {
	return ["tao", "jiu"].includes(get.name(card)) || get.type(card) === "equip";
}
