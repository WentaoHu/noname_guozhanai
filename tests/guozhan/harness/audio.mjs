import { lib, get } from "noname";
import { getCommanderInfo } from "/mode/guozhan/src/commanders.js";
import { rosterVoices } from "/noname/init/onload/rosterVoices.js";

const packs = [
	"guozhan_default", "guozhan_han", "guozhan_fenbi",
	"guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan",
	"guozhan_bingqing_shi", "guozhan_bingqing_nu", "guozhan_bingqing_fa",
];

// 在国战 startBefore 注册角色、继承和阵亡语音后，使用引擎解析实际文件名。
async function collectAudio() {
	const { default: mode } = await import("/mode/guozhan/index.js");
	const rosterSkills = Object.assign({}, ...Object.values(lib.imported.character || {}).map(pack => pack.skill), lib.skill, mode.skill);
	const players = new Set(packs.flatMap(pack => mode.characterSort.mode_guozhan[pack]));
	if (players.size !== 157) throw Error("请核对国战维护名单和分包数量");
	const generals = players.size;
	const skills = new Set();
	const files = new Set(["card/default.mp3"]);
	for (const name of lib.config.all.background_music) files.add("background/" + name + ".mp3");
	for (const name of Object.keys(lib.mode.guozhan.config.aozhan_bgm.item)) {
		if (name !== "random" && name !== "disabled") files.add("background/aozhan_" + name + ".mp3");
	}
	for (const sex of ["male", "female"]) {
		lib.quickVoice.forEach((_, index) => files.add("voice/" + sex + "/" + index + ".mp3"));
	}
	function add(paths) {
		for (const path of paths) files.add(path);
	}
	for (const player of players) {
		const follower = getCommanderInfo(player)?.follower;
		if (follower) players.add(follower);
		const character = lib.characterPack.mode_guozhan[player];
		add(get.Audio.die({ player }).fileList);
		for (const skill of character.skills) {
			skills.add(skill);
			add(rosterVoices(skill, player, rosterSkills));
			if (lib.skill[skill]) add(get.Audio.skill({ skill, player }).fileList);
		}
	}
	// 国战当前启用的牌包和应变牌堆的装备技能。
	const cards = new Set([...lib.config.cards, "yingbian"].flatMap(pack => lib.cardPack[pack] || []));
	for (const pile of [lib.guozhanPile, lib.guozhanPile_old, lib.guozhanPile_yingbian]) {
		for (const [, , name] of pile) cards.add(name);
	}
	for (const name of cards) {
		const card = lib.card[name];
		if (!card) continue;
		for (const skill of card.skills || []) skills.add(skill);
		for (const sex of ["male", "female"]) {
			files.add("card/" + sex + "/" + name + ".mp3");
			for (const [nature, voice] of Object.entries(lib.natureAudio[name] || {})) {
				if (voice === "default") files.add("card/" + sex + "/" + name + "_" + nature + ".mp3");
			}
		}
	}

	// Set 遍历会继续处理新发现的子技能、派生技能和借用的技能。
	for (const skill of skills) {
		const info = lib.skill[skill];
		if (!info) continue;
		for (const ref of [info.group, info.global, info.derivation, info.inherit, info.sourceSkill].flat()) {
			if (typeof ref === "string" && lib.skill[ref]) skills.add(ref);
		}
		// 例：谋断在结算中直接 addSkills("gz_shelie")，没有登记 derivation。
		for (const value of Object.values(info)) {
			if (typeof value !== "function") continue;
			for (const [, id] of value.toString().matchAll(/["'](gz_\w+)["']/g)) {
				if (lib.skill[id]) skills.add(id);
			}
		}
		for (const key of Object.keys(info.subSkill || {})) skills.add(skill + "_" + key);
		add(get.Audio.skill({ skill }).fileList);
		for (const player of [...(info.audioname || []), ...Object.keys(info.audioname2 || {})]) {
			if (players.has(player)) add(get.Audio.skill({ skill, player }).fileList);
		}
	}
	return { files: [...files], generals, followers: players.size - generals, skills: skills.size };
}

export async function runScenario() {
	try {
		window.report = await collectAudio();
	} catch (error) {
		window.report = { error: error.stack };
	}
}
