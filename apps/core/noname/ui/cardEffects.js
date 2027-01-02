import { game, get, lib, ui } from "noname";

const weaponStyles = {
	guanshi: "impact",
	guding: "impact",
	zhangba: "impact",
	hanbing: "frost",
	jilinqianyi: "frost",
	zhuque: "ember",
	gz_han_chixiao: "ember",
	zhuge: "bolt",
	qilin: "bolt",
};

const factionColors = {
	wei: "#9abfff",
	shu: "#ffa882",
	wu: "#a9ebbd",
	qun: "#e4c4a4",
	han: "#f6ce79",
	jin: "#d6b6ff",
};

const activeWeapons = new WeakMap();
let activeDecree;

export function findWeaponSkill(player, skill) {
	const source = lib.skill[skill]?.sourceSkill ?? skill;
	return player.getVEquips(1).find(weapon => {
		const skills = get.info(weapon, false)?.skills;
		return skills && game.expandSkills(skills.slice()).includes(source);
	});
}

function canAnimate(player) {
	return lib.config.animation && !lib.config.low_performance && ui.arena?.contains(player)
		&& !window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof player.animate === "function";
}

function makeEffect(className) {
	const effect = ui.create.div(className);
	effect.setAttribute("aria-hidden", "true");
	document.documentElement.appendChild(effect);
	return effect;
}

function showCard(parent, info) {
	// Use only the public face data, without attaching any real card ID or adding to a card pile.
	ui.create.card(parent, "noclick", true).init(info.slice(0, 4));
}

function removeAfter(effect, frames, duration) {
	const animation = effect.animate(frames, { duration, fill: "both" });
	const remove = () => effect.remove();
	animation.finished.then(remove, remove);
}

export function showWeaponEffect(player, [info, title, weaponId]) {
	if (!canAnimate(player)) return false;
	const weapon = Array.from(player.node.equips.children).find(node => {
		const vcard = node[node.cardSymbol];
		return weaponId != null ? vcard?.vcardID === weaponId : (vcard?.name ?? node.name) === info[2];
	});
	if (!weapon) return false;
	const box = weapon.getBoundingClientRect();
	if (!box.width || !box.height || box.right <= 0 || box.left >= innerWidth || box.bottom <= 0 || box.top >= innerHeight) return false;

	activeWeapons.get(weapon)?.remove();
	const cue = makeEffect(".weapon-effect-cue");
	activeWeapons.set(weapon, cue);
	const family = weaponStyles[info[2]] || "steel";
	cue.dataset.family = family;
	cue.style.setProperty("--weapon-x", Math.min(Math.max(box.left, 6), innerWidth - 118) + "px");
	cue.style.setProperty("--weapon-y", (box.top > 102 ? box.top - 90 : box.bottom + 4) + "px");
	const flash = ui.create.div(".weapon-effect-flash", cue);
	Object.assign(flash.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" });
	const badge = ui.create.div(".weapon-effect-badge", cue);
	showCard(badge, info);
	ui.create.div(".weapon-effect-name", badge).textContent = title;
	flash.animate([
		{ opacity: 0, transform: "scale(.86)" },
		{ opacity: 1, transform: "scale(1.05)", offset: 0.21 },
		{ opacity: 0, transform: family === "bolt" ? "scaleX(1.35)" : "scale(1.26)" },
	], { duration: 520, fill: "both" });
	badge.animate([
		{ transform: "translateY(8px) scale(.91)" },
		{ transform: "translateY(-2px) scale(1.02)", offset: 0.31 },
		{ transform: "translateY(0) scale(1)" },
	], { duration: 540, fill: "both", easing: "ease-out" });
	removeAfter(cue, [{ opacity: 0 }, { opacity: 1, offset: 0.16 }, { opacity: 1, offset: 0.74 }, { opacity: 0 }], 740);
	return true;
}

export function showFactionTrickEffect(player, [info, faction]) {
	if (!canAnimate(player)) return false;
	activeDecree?.remove();
	const cue = makeEffect(".faction-trick-effect");
	activeDecree = cue;
	cue.style.setProperty("--faction-ink", factionColors[faction] ?? factionColors.han);
	const shockwave = ui.create.div(".faction-trick-wave", cue);
	const seal = ui.create.div(".faction-trick-seal", cue);
	showCard(seal, info);
	const caption = ui.create.div(".faction-trick-caption", seal);
	ui.create.div(".faction-trick-name", caption).textContent = get.translation(info[2]);
	ui.create.div(".faction-trick-faction", caption).textContent = get.translation(faction) + " · 势力锦囊";
	shockwave.animate([
		{ opacity: 0, transform: "scale(.25)" },
		{ opacity: 0.85, transform: "scale(.78)", offset: 0.18 },
		{ opacity: 0, transform: "scale(2.45)" },
	], { duration: 600, delay: 100, fill: "both", easing: "ease-out" });
	seal.animate([
		{ opacity: 0, transform: "translateY(-24px) scale(1.24)" },
		{ opacity: 1, transform: "translateY(3px) scale(.97)", offset: 0.19 },
		{ opacity: 1, transform: "translateY(0) scale(1)", offset: 0.3 },
		{ opacity: 1, transform: "translateY(0) scale(1)" },
	], { duration: 680, fill: "both", easing: "ease-out" });
	removeAfter(cue, [{ opacity: 1 }, { opacity: 1, offset: 0.69 }, { opacity: 0 }], 1020);
	return true;
}
