import { generalDeathAudio, generalSkillAudio, legacyGeneralAudio } from "/mode/guozhan/src/character/generalAudio.js";
import { lib, get, game } from "noname";
import { getCommanderInfo } from "/mode/guozhan/src/commanders.js";
import { rosterVoices } from "/noname/init/onload/rosterVoices.js";
import { hanjinBasePile, hanjinLordEquipment } from "/mode/guozhan/src/info/hanjinPile.js";

import { guozhanRosterCharacterVisible } from "/mode/guozhan/src/pool.js";

const packs = [
	"guozhan_default", "guozhan_han", "guozhan_hanjin_jin", "guozhan_fenbi",
	"guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan",
	"guozhan_bingqing_shi", "guozhan_bingqing_nu", "guozhan_bingqing_fa", "guozhan_buchen_shang",
];

// 国战司马懿的改判技能沿用鬼才语音，不能按同名的另一项鹰视查找。
function checkSimayiVoices(rosterSkills) {
	const player = "gz_simayi";
	const skill = "gz_guicai";
	if (!lib.characterPack.mode_guozhan[player].skills.includes(skill)) throw Error("国战司马懿缺少改判技能");
	const expected = get.Audio.skill({ skill: "guicai", player }).fileList;
	const roster = rosterVoices(skill, player, rosterSkills);
	const inGame = get.Audio.skill({ skill, player }).fileList;
	if (!expected.length || [roster, inGame].some(files => files.length !== expected.length || expected.some(file => !files.includes(file)))) {
		throw Error("国战司马懿的改判技能应沿用鬼才语音");
	}
}

function checkSoldiers() {
	const soldiers = Object.keys(lib.characterPack.mode_guozhan).filter(name => name.startsWith("gz_shibing"));
	const general = "gz_caocao";
	const { canRemoveCharacter, hasMainCharacter, hasViceCharacter, updateSoldierName } = lib.element.Player.prototype;
	const files = player => get.Audio.die({ player }).fileList;
	const expected = files(general);
	if (!expected.length || !soldiers.length) throw Error("未加载士兵或曹操阵亡语音");
	const hiddenPair = { name: "unknown1", name1: general, name2: "gz_guanyu" };
	if (JSON.stringify(files(hiddenPair)) !== JSON.stringify(expected)) throw Error("双暗将阵亡应使用主将语音");
	for (const id of ["gz_han_huangfusong", "gz_han_zhangrang", "gz_han_jianshuo", "gz_han_liuxie", "gz_han_liubian", "gz_re_yuanshao"]) {
		if (!files(id).includes("die/" + id + ".mp3")) throw Error(id + " 阵亡语音错误");
	}
	// 只明置士兵时，连技能解析器也不应调用。
	const previousSpeak = lib.config.background_speak;
	const { die, skill } = get.Audio;
	let calls = 0;
	try {
		lib.config.background_speak = true;
		get.Audio.die = get.Audio.skill = () => {
			calls++;
			return { fileList: [] };
		};
		for (const name of soldiers) game.preloadGuozhanAudio({ name1: name, name2: general, isUnseen: slot => slot === 1 });
	} finally {
		lib.config.background_speak = previousSpeak;
		get.Audio.die = die;
		get.Audio.skill = skill;
	}
	if (calls) throw Error("士兵不应预加载语音");

	for (const soldier of soldiers) {
		const hidden = { name: soldier, name1: soldier, name2: general, isUnseen: slot => slot === 1 };
		updateSoldierName.call(hidden);
		if (hidden.name !== soldier) throw Error(soldier + " 暴露了暗置副将");
		if (files(soldier).length) throw Error(soldier + " 不应加载阵亡语音");
		for (const [name1, name2] of [[soldier, general], [general, soldier]]) {
			const pair = { name: name1, name1, name2, isUnseen: () => false };
			if (canRemoveCharacter.call({ name1, name2, hasMainCharacter, hasViceCharacter })) throw Error(soldier + " 允许移除最后一名武将");
			if (JSON.stringify(files(pair)) !== JSON.stringify(expected)) throw Error(name1 + " / " + name2 + " 阵亡语音错误");
			updateSoldierName.call(pair);
			if (pair.name !== general) throw Error(name1 + " / " + name2 + " 组合名错误");
		}
	}
	return soldiers.length;
}

// 在国战 startBefore 注册角色、继承和阵亡语音后，使用引擎解析实际文件名。
async function collectAudio() {
	const { default: mode } = await import("/mode/guozhan/index.js");
	const rosterSkills = Object.assign({}, ...Object.values(lib.imported.character || {}).map(pack => pack.skill), lib.skill, mode.skill);
	const sort = mode.characterSort.mode_guozhan;
	const players = new Set(packs.flatMap(pack => sort[pack]));
	let expected = 193;
	for (const [pack, count, archived] of [["guozhan_buchen_zhong", 21, 2], ["guozhan_buchen_xia", 22, 10]]) {
		if (sort[pack].length === archived) continue;
		if (sort[pack].length !== count) throw Error(pack + " 人数异常");
		for (const id of sort[pack]) players.add(id);
		expected += count;
	}
	if (players.size !== expected) throw Error("请核对国战维护名单和分包数量");
	const portraits = new Set();
	for (const pack of ["guozhan_hanjin_jin", "guozhan_buchen_zhong", "guozhan_buchen_xia"]) {
		if (pack !== "guozhan_hanjin_jin" && sort[pack].length < 21) continue;
		for (const id of sort[pack]) {
			if (Object.values(sort).filter(list => list.includes(id)).length !== 1) throw Error("重复入池 " + id);
			const follower = getCommanderInfo(id)?.follower;
			for (const name of [id, follower].filter(Boolean)) {
				const general = lib.characterPack.mode_guozhan[name];
				if (general.img !== "image/guozhan/character/" + name + ".jpg") throw Error("立绘路径错误 " + name);
				for (const key of general.skills) {
					if (!lib.skill[key] || !lib.translate[key + "_info"]) throw Error("缺少技能或说明 " + key);
				}
				portraits.add(general.img);
			}
		}
	}
	for (const path of portraits) {
		const response = await fetch("/" + path);
		if (!response.ok) throw Error("无法读取 " + path);
		const image = await createImageBitmap(await response.blob());
		if (!image.width || !image.height) throw Error("立绘解码失败 " + path);
		image.close();
	}
	checkSimayiVoices(rosterSkills);
	const soldiers = checkSoldiers();
	const mateng = get.Audio.die({ player: "gz_mateng" }).fileList;
	if (!mateng.includes("die/gz_mateng.mp3")) throw Error("马腾阵亡语音错误");
	const pearl = get.Audio.skill({ skill: "dinglanyemingzhu_skill" }).fileList;
	if (pearl.length) throw Error("定澜夜明珠应跳过技能配音");
	const previousAudio = game.playAudio;
	const previousFlag = lib.config.background_audio;
	const paths = [];
	try {
		lib.config.background_audio = true;
		game.playAudio = options => paths.push(options.path);
		for (const sex of ["male", "female"]) {
			for (const name of ["gz_sihaiguiping", "tao", "zhaoshu", "dinglanyemingzhu", "gz_dangguzhihuo", "sha"]) game.playCardAudio(name, sex);
		}
	} finally {
		game.playAudio = previousAudio;
		lib.config.background_audio = previousFlag;
	}
	if (paths.join() !== "card/male/gz_guguoanbang.mp3,card/male/sha,card/female/gz_guguoanbang.mp3,card/female/sha") throw Error("卡牌播放路径异常 " + paths.join());
	const generalVoiceFiles = new Set();
	const missingGeneralSkillVoices = [];
	for (const id of players) {
		const character = lib.characterPack.mode_guozhan[id];
		if (!guozhanRosterCharacterVisible(character, id)) continue;
		if (id === "gz_shibing_fuxin_sishi" || id === "gz_shibing_wenhu") {
			if (get.Audio.die({ player: id }).fileList.length) throw Error("晋翼从不应播放阵亡语音");
			for (const skill of character.skills) {
				const files = get.Audio.skill({ skill, player: id }).fileList;
				if (!files.length) missingGeneralSkillVoices.push(id + " " + skill);
				for (const file of files) generalVoiceFiles.add(file);
			}
			continue;
		}
		const expectedFiles = generalDeathAudio[id]?.map(file => "die/" + file);
		const actualFiles = get.Audio.die({ player: id }).fileList;
		if (!expectedFiles?.length || JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles) || actualFiles.some(file => !file.startsWith("die/" + id))) {
			throw Error("Invalid standalone death audio: " + id + " " + actualFiles);
		}
		for (const file of actualFiles) generalVoiceFiles.add(file);
		for (const skill of character.skills) {
			const skillFiles = get.Audio.skill({ skill, player: id }).fileList;
			// 代行是纯静默同步，未监听实际技能发动。
			if (!skillFiles.length && skill !== "gz_hj_daixing") missingGeneralSkillVoices.push(id + " " + skill);
			for (const file of skillFiles) generalVoiceFiles.add(file);
		}
	}
	if (missingGeneralSkillVoices.length) throw Error("Missing public general skill voice: " + missingGeneralSkillVoices.join(", "));
	for (const [skill, expectedFiles] of Object.entries(generalSkillAudio)) {
		// Harness substitutes mode.start; register actual subskills as the game does
		// during finishCards, before asking the audio resolver for them.
		const split = skill.lastIndexOf("_");
		const parent = skill.slice(0, split);
		if (lib.skill[parent]?.subSkill?.[skill.slice(split + 1)]) game.finishSkill(parent);
		const actualFiles = get.Audio.skill({ skill }).fileList;
		if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) throw Error("Invalid standalone skill audio: " + skill + " " + actualFiles);
		for (const file of actualFiles) generalVoiceFiles.add(file);
	}
	const generals = players.size;
	const skills = new Set();
	const files = new Set(["card/default.mp3", ...legacyGeneralAudio, ...generalVoiceFiles]);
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
	const equipmentNames = new Set();
	for (const pile of [lib.guozhanPile, lib.guozhanPile_old, lib.guozhanPile_yingbian, hanjinBasePile]) {
		for (const [, , name] of pile) {
			cards.add(name);
			if (lib.card[name]?.type === "equip") equipmentNames.add(name);
		}
	}
	for (const [name, rule] of Object.entries(hanjinLordEquipment)) {
		if (lib.card[name]?.type !== "equip") throw Error("君主装备定义缺失 " + name);
		for (const cardName of [name, rule.replacement].filter(Boolean)) {
			cards.add(cardName);
			if (lib.card[cardName]?.type === "equip") equipmentNames.add(cardName);
		}
	}
	const equipmentFiles = auditEquipmentAudio(equipmentNames);
	add(equipmentFiles);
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
	return { files: [...files], generalVoiceFiles: [...generalVoiceFiles], equipmentFiles, equipmentCards: equipmentNames.size, generals, soldiers, followers: players.size - generals, skills: skills.size };
}

// Audit both the actual equipment announcement requests and the skill audio resolver.
function auditEquipmentAudio(names) {
	const files = new Set(), skills = new Set();
	const previousAudio = game.playAudio;
	const previousFlag = lib.config.background_audio;
	const previousEquipFlag = lib.config.equip_audio;
	try {
		lib.config.background_audio = lib.config.equip_audio = true;
		game.playAudio = options => {
			if (typeof options?.path !== "string") throw Error("无法解析装备音频请求");
			files.add(options.path.endsWith(".mp3") ? options.path : options.path + ".mp3");
		};
		for (const name of names) {
			for (const sex of ["male", "female"]) game.playCardAudio(name, sex);
			for (const skill of lib.card[name].skills || []) skills.add(skill);
		}
	} finally {
		game.playAudio = previousAudio;
		lib.config.background_audio = previousFlag;
		lib.config.equip_audio = previousEquipFlag;
	}
	for (const skill of skills) {
		const info = lib.skill[skill];
		if (!info) continue;
		for (const ref of [info.group, info.global, info.inherit, info.derivation, info.sourceSkill].flat()) {
			if (typeof ref === "string" && lib.skill[ref]) skills.add(ref);
		}
		for (const key of Object.keys(info.subSkill || {})) skills.add(skill + "_" + key);
		for (const file of get.Audio.skill({ skill }).fileList) files.add(file);
	}
	for (const file of ["card/male/qinggang.mp3", "card/female/zhuge.mp3", "skill/qinggang_skill.mp3", "skill/zhangba_skill.mp3", "skill/tengjia1.mp3"]) {
		if (!files.has(file)) throw Error("已有装备语音不应消失 " + file);
	}
	return [...files].sort();
}

export async function runScenario() {
	try {
		window.report = await collectAudio();
	} catch (error) {
		window.report = { error: error.stack };
	}
}
