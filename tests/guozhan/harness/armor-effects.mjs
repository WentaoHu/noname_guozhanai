import { game, lib, ui, _status } from "noname";
import { setup } from "./game.mjs";

export async function runScenario(event) {
	const players = [
		["caocao", "xiahoudun", null],
		["liubei", "zhaoyun", "bagua"],
		["sunce", "zhouyu", "tengjia"],
		["lvbu", "huatuo", "renwang"],
		["guanyu", "machao", "baiyin"],
		["zhangfei", "huangzhong", "minguangkai"],
		["sunquan", "ganning", "taipingyaoshu"],
		["xuzhu", "zhangliao", "heiguangkai"],
	].map(([main, vice, armor]) => ({
		main: "gz_" + main,
		vice: "gz_" + vice,
		hidden: ["vice"],
		hp: 4,
		maxHp: 4,
		equip: armor ? [armor + ":club:2"] : [],
	}));
	await setup(event, { players, commanders: false, deck: Array(80).fill("sha:club:8") });
	const [actor, bagua, vine, shield, lion, light, peace, black] = game.players;
	_status.gameStarted = _status.videoInited = true;
	_status.currentPhase = actor;
	lib.config.animation = true;
	ui.updatex();
	const effects = [];
	const show = actor.$weaponSkillEffect;
	for (const player of game.players) {
		player.$weaponSkillEffect = function (data) {
			const step = _status.event;
			effects.push([data[0][2], step.name, step.name === "bagua_skill" ? step.getTrigger().result?.card?.name : null]);
			return show.call(this, data);
		};
	}
	window.armorChecks = [];
	async function check(label, target, action, damage, effect) {
		effects.length = 0;
		const hp = target.hp;
		const before = lib.video.length;
		await action();
		const records = lib.video.slice(before);
		const videos = records.filter(e => e.type === "weaponSkillEffect").length;
		const judged = records.some(e => e.type === "judge1");
		window.armorChecks.push({ label, damage: hp - target.hp, expected: damage, effect, videos, judged, events: effects.slice() });
	}
	const use =
		(target, name = "sha", nature, suit = "spade") =>
		async () => {
			const card = game.createCard2(name, suit, 7, nature);
			actor.directgain([card]);
			await actor.useCard(card, target, false);
		};
	// Fix the decision and the top card only. Use the engine for judgement and response.
	lib.skill.bagua_skill.check = () => true;
	ui.cardPile.prepend(game.createCard2("tao", "heart", 6));
	await check("red judgement", bagua, use(bagua), 0, "bagua");
	ui.cardPile.prepend(game.createCard2("sha", "club", 8));
	await check("black judgement", bagua, use(bagua), 1, null);
	lib.skill.bagua_skill.check = () => false;
	await check("decline judgement", bagua, use(bagua), 1, null);
	await check(
		"black judgement, manual dodge",
		bagua,
		async () => {
			lib.skill.bagua_skill.check = () => true;
			ui.cardPile.prepend(game.createCard2("sha", "spade", 8));
			bagua.directgain([game.createCard2("shan", "diamond", 2)]);
			await use(bagua)();
		},
		0,
		null
	);
	await check("normal slash", vine, use(vine), 0, "tengjia");
	await check("barbarians", vine, use(vine, "nanman"), 0, "tengjia");
	await check("arrows", vine, use(vine, "wanjian"), 0, "tengjia");
	await check("fire hit", vine, use(vine, "sha", "fire"), 2, "tengjia");
	vine.directgain([game.createCard2("shan", "heart", 2)]);
	await check("fire dodged", vine, use(vine, "sha", "fire"), 0, null);
	await check("black slash", shield, use(shield), 0, "renwang");
	await check("red slash", shield, use(shield, "sha", null, "heart"), 1, null);
	await check("one damage", lion, () => lion.damage(1, actor), 1, null);
	await check("damage cap", lion, () => lion.damage(2, actor), 1, "baiyin");
	await check("fire blocked", light, use(light, "sha", "fire"), 0, "minguangkai");
	await check("element blocked", peace, () => peace.damage(1, "thunder", actor), 0, "taipingyaoshu");
	await check("non-elemental", peace, () => peace.damage(1, actor), 1, null);
	await check("single target", black, use(black), 1, null);
	await check("multi target", black, use([black, light]), 0, "heiguangkai");
	function replaceArmor(player, name) {
		for (const card of player.getVEquips(2)) player.removeVirtualEquip(card);
		player.node.equips.replaceChildren();
		player.directequip([game.createCard2(name, "club", 2)]);
	}
	replaceArmor(peace, "gz_hj_peace_spell");
	await check("Han Jin elemental", peace, () => peace.damage(1, "fire", actor), 0, "gz_hj_peace_spell");
	await check("Han Jin normal", peace, () => peace.damage(1, actor), 1, null);
	replaceArmor(black, "gz_hj_jinxiu_zhengpao");
	lib.skill.gz_hj_jinxiu_zhengpao_skill.check = () => true;
	// Resolve the gain attempt through the normal event queue, but prevent the gain.
	lib.skill.test_cancel_robe_gain = {
		trigger: { player: "gainBefore" },
		forced: true,
		silent: true,
		filter(e) {
			return e.getParent().name === "gz_hj_jinxiu_zhengpao_skill";
		},
		async content(e, t) {
			t.cancel();
		},
	};
	black.addSkill("test_cancel_robe_gain");
	black.hp = 4;
	await check("robe gain prevented", black, use(black), 1, null);
	black.removeSkill("test_cancel_robe_gain");
	await check("robe gain", black, use(black), 1, "gz_hj_jinxiu_zhengpao");
	await check("robe already has suit", black, use(black), 1, null);
	replaceArmor(lion, "huxinjing");
	lib.skill.huxinjing.check = () => true;
	await check("nonlethal", lion, () => lion.damage(1, actor), 1, null);
	await check("lethal prevented", lion, () => lion.damage(1, actor), 0, "huxinjing");
	replaceArmor(shield, "gz_hj_zouyu_fan");
	const source = "gz_hj_zouyu_fan_skill";
	const backup = source + "_backup";
	lib.skill[backup] = lib.skill[source].chooseButton.backup([["基本", "", "shan"]], shield);
	lib.skill[backup].sourceSkill = source;
	await check("banner response", shield, () => shield.respond({ card: lib.skill[backup].viewAs, cards: [], skill: backup }), 0, "gz_hj_zouyu_fan");
	lib.skill[backup] = lib.skill[source].chooseButton.backup([["基本", "", "sha"]], shield);
	lib.skill[backup].sourceSkill = source;
	await check("banner use", shield, () => shield.useCard(lib.skill[backup].viewAs, [], light, backup, false), 0, "gz_hj_zouyu_fan");
	window.armorDone = true;
}
