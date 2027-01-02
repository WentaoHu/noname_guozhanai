import { protectReserve } from "./ai/strategy/team.js";
import { evaluateFollower, followerView, generalLoss } from "./ai/commander.js";
import { printAttackValue, printValue } from "./ai/commanderValue.js";
import { response, responseView } from "./ai/knowledge/index.js";
import { attitudeOf, isAlly, savablePeach } from "./ai/queries.js";
import { protectsLife } from "./skill/character/bianAI.js";
import { publicRevival, visibleSkill } from "./skill/character/shiRescue.js";
import { game, get, lib, ui, _status } from "noname";
import { guozhanCommandersEnabled } from "./pool.js";
import xiyuanSkills from "./skill/character/xiyuan.js";

const xiliang = {
	follower: "gz_shibing_xiliang",
	name: "西凉精骑",
	factions: ["shu", "qun"],
	skills: ["gz_xiliang"],
};

const commanders = {
	gz_han_fuwan: {
		follower: "gz_shibing_mushun",
		name: "穆顺",
		factions: ["han"],
		card: "shan",
		cardName: "闪",
		unique: true,
		skills: ["gz_mushun_discard"],
	},
	gz_han_jianshuo: {
		follower: "gz_shibing_xiyuanjun",
		name: "西园军",
		factions: ["han"],
		card: "shan",
		cardName: "闪",
		skills: ["gz_xiyuanjun"],
	},
	gz_guanyu: {
		follower: "gz_shibing_zhoucang",
		name: "周仓",
		factions: ["shu"],
		card: "jiu",
		cardName: "酒",
		unique: true,
		skills: ["gz_piganlidan"],
	},
	gz_zhaoyun: {
		follower: "gz_shibing_baima",
		name: "白马义从",
		factions: ["shu"],
		card: "wuxie",
		cardName: "无懈可击",
		skills: ["gz_baima"],
	},
	gz_machao: { ...xiliang, card: "sha", cardName: "杀" },
	gz_mateng: { ...xiliang, card: "sha", cardName: "杀" },
	gz_hansui: { ...xiliang, card: "zhujinqiyuan", cardName: "逐近弃远" },
	gz_lvbu: {
		follower: "gz_shibing_bingzhou",
		name: "并州狼骑",
		factions: ["qun"],
		card: "sha",
		cardName: "杀",
		skills: ["gz_bingzhou"],
	},
	gz_zhangjiao: {
		follower: "gz_shibing_huangjin_leishi",
		name: "黄巾雷使",
		factions: ["qun"],
		card: "tiesuo",
		cardName: "铁索连环",
		skills: ["gz_huangjin_leishi"],
	},
	gz_zhangliao: {
		follower: "gz_shibing_bingzhou",
		name: "并州狼骑",
		factions: ["wei"],
		card: "sha",
		cardName: "杀",
		skills: ["gz_bingzhou"],
	},
	gz_xuzhu: {
		follower: "gz_shibing_huwei",
		name: "虎卫军",
		factions: ["wei"],
		card: "juedou",
		cardName: "决斗",
		skills: ["gz_huwei"],
	},
	gz_dianwei: {
		follower: "gz_shibing_huwei",
		name: "虎卫军",
		factions: ["wei"],
		card: "juedou",
		cardName: "决斗",
		skills: ["gz_huwei"],
	},
	gz_ganning: {
		follower: "gz_shibing_jinfan",
		name: "锦帆军",
		factions: ["wu"],
		card: "wuxie",
		cardName: "无懈可击",
		skills: ["gz_jinfan"],
	},
	gz_re_taishici: {
		follower: "gz_shibing_qua",
		name: "曲阿小将",
		factions: ["wu"],
		card: "sha",
		cardName: "杀",
		unique: true,
		skills: ["gz_qua"],
	},
	gz_caoren: {
		follower: "gz_shibing_niujin",
		name: "牛金",
		factions: ["wei"],
		card: "wuxie",
		cardName: "国无懈可击",
		unique: true,
		skills: ["gz_niujin"],
	},
	gz_lijue: {
		follower: "gz_shibing_feixiong",
		name: "飞熊军",
		factions: ["qun"],
		card: "huogong",
		cardName: "火攻",
		skills: ["gz_feixiong"],
	},
	gz_guosi: {
		follower: "gz_shibing_feixiong",
		name: "飞熊军",
		factions: ["qun"],
		card: "huogong",
		cardName: "火攻",
		skills: ["gz_feixiong"],
	},
	gz_zangba: {
		follower: "gz_shibing_qingzhou",
		name: "青州精锐",
		factions: ["wei", "qun"],
		card: "sha",
		nature: "thunder",
		cardName: "雷杀",
		skills: ["gz_qingzhou"],
	},
	gz_chendong: {
		follower: "gz_shibing_lujiang",
		name: "庐江上甲",
		factions: ["wu"],
		card: "lulitongxin",
		cardName: "勠力同心",
		skills: ["gz_lujiang"],
	},
	gz_jun_zhangjiao: {
		follower: "gz_shibing_huangjin_leishi",
		name: "黄巾雷使",
		factions: ["qun"],
		card: "tiesuo",
		cardName: "铁索连环",
		skills: ["gz_huangjin_leishi"],
	},
	gz_jiangwei: {
		follower: "gz_shibing_bazhen",
		name: "八阵兵",
		factions: ["shu"],
		card: "shan",
		cardName: "闪",
		skills: ["gz_bazhen"],
	},
	gz_hj_malong: {
		follower: "gz_shibing_bazhen",
		name: "八阵兵",
		factions: ["jin"],
		card: "shan",
		cardName: "闪",
		skills: ["gz_bazhen"],
	},
	gz_wangping: {
		follower: "gz_shibing_wudang",
		name: "无当飞军",
		factions: ["shu"],
		card: "sha",
		cardName: "杀",
		skills: ["gz_wudang"],
	},
	gz_zhangxiu: {
		follower: "gz_shibing_huche",
		name: "胡车儿",
		factions: ["qun"],
		card: "shunshou",
		cardName: "顺手牵羊",
		unique: true,
		skills: ["gz_huche"],
	},
	gz_zhurong: {
		follower: "gz_shibing_xiangbing",
		name: "象兵",
		factions: ["shu"],
		card: "sha",
		cardName: "杀",
		ignoreDistance: true,
		skills: ["gz_xiangbing"],
	},
};

// 同种翼从共享身份和技能，各统领独立指定印牌。
const troops = {
	danyang: { follower: "gz_shibing_danyang", name: "丹阳青巾", factions: ["han", "wu"], skills: ["gz_bq_danyang"] },
	hubao: { follower: "gz_shibing_hubao", name: "虎豹骑", factions: ["wei"], skills: ["gz_bq_hubao"] },
	jiefan: { follower: "gz_shibing_jiefan", name: "解烦卫", factions: ["wu"], skills: ["gz_bq_jiefan"] },
	xianzhen: { follower: "gz_shibing_xianzhen", name: "陷阵营", factions: ["qun"], skills: ["gz_bq_xianzhen"] },
	suwei: { follower: "gz_shibing_suwei", name: "宿卫中军", factions: ["jin"], skills: ["gz_bq_suwei"] },
	wudang: commanders.gz_wangping,
	qingzhou: commanders.gz_zangba,
};

commanders.gz_zhugeke = { ...troops.danyang, card: "jiedao", cardName: "借刀杀人" };
commanders.gz_bq_taoqian = { ...troops.danyang, card: "sha", cardName: "杀" };
commanders.gz_bq_caochun = { ...troops.hubao, card: "sha", cardName: "杀" };
commanders.gz_bq_caozhen = { ...troops.hubao, card: "shan", cardName: "闪" };
commanders.gz_bq_zhangyi = { ...troops.wudang, card: "sha", cardName: "杀" };
commanders.gz_bq_heqi = { ...troops.danyang, card: "zhujinqiyuan", cardName: "逐近弃远" };
commanders.gz_bq_handang = { ...troops.jiefan, card: "sha", cardName: "杀" };
commanders.gz_bq_gaoshun = { ...troops.xianzhen, card: "zhujinqiyuan", cardName: "逐近弃远" };
commanders.gz_bq_guanhai = { ...troops.qingzhou, card: "tiesuo", cardName: "铁索连环" };
commanders.gz_bq_mengguan = { ...troops.suwei, card: "zhujinqiyuan", cardName: "逐近弃远" };

commanders.gz_bc_gongsunzan = { ...commanders.gz_zhaoyun, factions: ["qun", "han"], card: "zhujinqiyuan", cardName: "逐近弃远" };
commanders.gz_bc_zhangbaozhangliang = { ...commanders.gz_zhangjiao, card: "shuiyanqijunx", cardName: "水淹七军" };
commanders.gz_bc_zhouchu = { follower: "gz_shibing_wunan_jun", name: "无难军", factions: ["wu", "jin"], skills: ["gz_bc_wunan"], card: "sha", cardName: "杀" };

const sishi = { follower: "gz_shibing_fuxin_sishi", name: "腹心死士", factions: ["jin"], skills: ["gz_hanjin_jin_fuxin"] };
commanders.gz_hanjin_jin_simashi = { ...sishi, card: "chuqibuyi", cardName: "♥出其不意〈助战→目标+1〉", suit: "heart" };
commanders.gz_hanjin_jin_simayi = { ...sishi, card: "diaohulishan", cardName: "调虎离山" };
commanders.gz_hanjin_jin_wenyang = {
	follower: "gz_shibing_wenhu", name: "文虎", factions: ["jin"], unique: true,
	skills: ["gz_hanjin_jin_weizhan"], card: "sha", nature: "ice", cardName: "冰杀",
};

const definitions = [...new Map(Object.values(commanders).map(entry => [entry.follower, entry])).values()];
const names = player => [player.name1, player.name2];
const isSoldier = name => name?.startsWith("gz_shibing");
const isFaction = identity => identity && !["unknown", "ye"].includes(identity);

export const followerCharacters = Object.fromEntries(
	definitions.map(entry => [
		entry.follower,
		new lib.element.Character({
			sex: entry.sex || "male",
			group: entry.factions[0],
			hp: 0,
			maxHp: 0,
			skills: entry.skills || [],
			isUnseen: true,
			img: "image/guozhan/character/" + entry.follower + ".jpg",
		}),
	])
);

export const commanderTitles = Object.fromEntries(Object.entries(commanders).map(([general, entry]) => [general, `统领${entry.unique ? "（限一）" : ""}：${entry.name}｜【${entry.cardName}】${entry.ignoreDistance ? "（无距离限制）" : ""}`]));

export function getCommanderInfo(name) {
	return Object.hasOwn(commanders, name) ? commanders[name] : undefined;
}

export const commanderTranslations = {
	gz_bq_danyang: "丹阳青巾",
	gz_bq_danyang_info: "锁定技，每回合每名角色限一次，当你使用牌指定一名拥有丹阳青巾的角色为目标后，你摸一张牌。",
	gz_bq_hubao: "虎豹骑",
	gz_bq_hubao_info: "每回合首张由拥有虎豹骑的角色使用且目标唯一的【杀】结算后，你可以对相同目标使用一张【杀】并摸一张牌。",
	gz_bq_jiefan: "解烦卫",
	gz_bq_jiefan_info: "限定技，出牌阶段，你可以弃置两张牌并令一名角色回复1点体力。若为你，则你复原自己一个“出牌阶段限一次”的技能，否则你复原其一个限定技。",
	gz_bq_xianzhen: "陷阵营",
	gz_bq_xianzhen_info: "当你使用【杀】造成伤害时，你可以弃置一张【桃】、【酒】或装备牌，然后此伤害+1。",
	gz_bq_suwei: "宿卫中军",
	gz_bq_suwei_info: "其他势力角色回合结束时，你可以判定X次（X为你本回合使用过的牌数），其中每包含一种颜色，你视为对其使用一张【杀】。",
	...Object.fromEntries(Object.entries(commanders).map(([general, entry]) => [
		general + "_commander_notes",
		`${entry.unique ? "偏将（限一）" : "翼从"}：${entry.name}。印牌：【${entry.cardName}】${entry.ignoreDistance ? "（无距离限制）" : ""}。`
			+ "统领明置后，同势力有士兵的角色可以将士兵升级为翼从。没有士兵的同势力角色可移除一张符合条件的武将牌，视为使用对应牌。"
			+ (entry.unique ? "该偏将的获取和对应牌的使用分别全场限一次。" : ""),
	])),
	...Object.fromEntries(definitions.map(entry => [entry.follower, entry.name])),
	gz_commander_badge: "统领",
	gz_commander_badge_bg: "统",
	_gz_commander: "统领",
	_gz_commander_info: "已确定势力且没有士兵的角色，可以移除一张武将牌，视为使用本势力已明置统领所指定的牌。已明置的君主、野心家专属武将和提供本次牌名的统领不可移除。以此法获得的士兵只能升级为本次印牌统领对应的翼从。翼从按兵种记录可用势力，不单独属于某一国。偏将的获取与印牌次数分别全场限一次。",
	gz_mushun_discard: "穆顺",
	gz_mushun_discard_info: "每回合限一次，当你弃置任意角色的牌或被其他角色弃置牌后，你可以获得其中一张。若如此做，本回合你下次弃置任意角色的牌或被其他角色弃置牌后，你失去1点体力。",
	gz_mushun_discard_due: "穆顺",
	gz_mushun_discard_due_info: "本回合下一次你弃置角色的牌或其他角色弃置你的牌时，你失去1点体力。",
	gz_piganlidan: "披肝沥胆",
	gz_piganlidan_info: "当你使用【杀】后，你可以将此【杀】或目标角色使用的【闪】交给另一名其他角色，若其以此法获得红色牌，其可以对你攻击范围内的一名角色使用一张【杀】。",
	gz_baima: "白马义从",
	gz_baima_info: "当你使用或打出【闪】时，你可以获得对方的一张牌。",
	gz_bingzhou: "并州狼骑",
	gz_bingzhou_info: "出牌阶段限一次，你可以令一名其他角色视为对你使用一张【决斗】，本回合你与其距离视为1。",
	gz_huangjin_leishi: "黄巾雷使",
	gz_huangjin_leishi_info: "每回合首次有角色不因使用手牌而造成伤害时，你可以弃置一张手牌并判定，若为：黑色，此伤害+1；红色，其获得此判定牌。",
	gz_xiliang: "西凉精骑",
	gz_xiliang_info: "结束阶段，你可以使用一张【杀】；当你使用【杀】指定攻击范围内没有你的角色为目标后，你可以令其弃置一张牌。",
	gz_xiangbing: "象兵",
	gz_xiangbing_info: "锁定技，当你使用【杀】后，你视为对受到此【杀】伤害的目标角色使用一张【南蛮入侵】；当你受到火焰伤害后，你视为对所有相邻角色使用一张【杀】。",
	gz_xiyuanjun_info: "与你势力相同的角色出牌阶段开始时，你可以选择一名角色的一张手牌，本回合此牌对所有角色可见且其不能使用或打出之，其受到伤害后来源获得之。",
	gz_xiyuanjun_sealed: "西园军",
	visible_gz_xiyuanjun: "西园军封牌",
	gz_xiyuanjun_sealed_bg: "封",
	gz_xiyuanjun: "西园军",
	gz_xiyuanjun_ab: "西园军",
	gz_mushun_discard_ab: "穆顺",
	gz_bingzhou: "并州狼骑",
	gz_bingzhou_info: "出牌阶段限一次，你可以令一名其他角色视为对你使用一张【决斗】，本回合你与其距离视为1。",
	gz_huwei: "虎卫军",
	gz_huwei_info: "每回合结束时，若你本回合共计造成和受到过的伤害数大于1，你可以移动场上一张牌。",
	gz_niujin: "牛金",
	gz_niujin_info: "与你势力相同的角色回合结束时，你可以使用每种类别至多各一张牌，你以此法杀死角色后摸三张牌。",
	gz_jinfan: "锦帆军",
	gz_jinfan_info: "每回合每颜色限一次，你弃置任意角色的牌后，你可以弃置一张其中包含的颜色的牌，然后摸两张牌。",
	gz_qua: "曲阿小将",
	gz_qua_info: "每回合限一次，当你使用牌后，若此牌目标与你本回合上一张使用牌的目标不完全相同，你可以对这两张牌的重合目标各造成1点伤害。",
	gz_feixiong: "飞熊军",
	gz_feixiong_info: "限定技，出牌阶段，你可以选择一名体力值与你相同的其他角色，依次视为对其使用【顺手牵羊】和【杀】。",
	gz_qingzhou: "青州精锐",
	gz_qingzhou_info: "出牌阶段限一次，你可以令一名手牌数最小的角色弃置一张手牌，或对其造成1点伤害。",
	gz_lujiang: "庐江上甲",
	gz_lujiang_info: "出牌阶段限X次（X为拥有此技能的角色数），你可以调整手牌至装备区的牌数。若因此弃牌，你此阶段使用【杀】的次数+1。",
	gz_bazhen: "八阵兵",
	gz_bazhen_info: "轮次技，每名八阵兵每轮限一次。一名角色的出牌阶段开始时，你可以视为使用【调虎离山】。此牌结算中，其可以将【杀】当【无懈可击】使用。",
	gz_wudang: "无当飞军",
	gz_wudang_info: "当你使用【杀】造成伤害时，你可以防止受伤角色本回合下一次回复体力，当前回合结束时，若其未触发此效果，其弃置每区域各一张牌。",
	gz_huche: "胡车儿",
	gz_huche_info: "轮次技，与你互相在攻击范围内的角色出牌阶段开始时，你可以获得其装备区的一张牌并可使用之。若因此离开其攻击范围，你摸一张牌。",
};

function applyLimit(kind, follower) {
	_status.guozhanCommanderLimits ??= { recruited: [], printed: [] };
	_status.guozhanCommanderLimits[kind].add(follower);
}

function spendLimit(kind, entry) {
	if (!entry.unique) return true;
	if (!available(entry, kind)) return false;
	_status.postReconnect.guozhanCommanderLimits ??= [
		function (limits) {
			_status.guozhanCommanderLimits = limits;
		},
		null,
	];
	game.broadcastAll(applyLimit, kind, entry.follower);
	_status.postReconnect.guozhanCommanderLimits[1] = _status.guozhanCommanderLimits;
	return true;
}

function available(entry, kind) {
	return !entry.unique || !_status.guozhanCommanderLimits?.[kind].includes(entry.follower);
}

function activeCommanders(identity) {
	if (!isFaction(identity) || !guozhanCommandersEnabled(get.guozhanPoolSettings())) return [];
	return game.filterPlayer(player => player.identity === identity).flatMap(owner => [0, 1].flatMap(slot => {
		if (owner.isUnseen(slot)) return [];
		const general = owner["name" + (slot + 1)];
		const entry = commanders[general];
		return entry?.factions.includes(identity) ? [{ general, owner, entry }] : [];
	}));
}

function removableSlots(player, commander) {
	if (!player.canRemoveCharacter()) return [];
	return names(player).flatMap((name, slot) => {
		if (!name || name === commander) return [];
		if (!player.isUnseen(slot) && (get.is.jun(name) || get.character(name).group === "ye")) return [];
		return [slot];
	});
}

function printOptions(player, name, used) {
	return activeCommanders(player.identity).filter(({ general, entry }) => {
		if (name && name !== entry.card) return false;
		if (used && (Boolean(entry.ignoreDistance) !== Boolean(used.guozhanPrintedRange) || (entry.nature || null) !== (used.nature || null))) return false;
		return available(entry, "printed") && removableSlots(player, general).length;
	});
}

function printedCard(entry) {
	const card = { name: entry.card, isCard: true, nature: entry.nature };
	if (entry.suit) {
		card.suit = entry.suit;
		card.yingbian = false;
		card.cardtags = ["yingbian_zhuzhan", "yingbian_add"];
	}
	if (entry.ignoreDistance) card.guozhanPrintedRange = true;
	return card;
}

function cardChoices(event, player) {
	if (!player || !event?.filterCard) return [];
	const seen = new Set();
	const links = [];
	for (const { entry } of printOptions(player)) {
		const ranged = Boolean(entry.ignoreDistance);
		const key = [entry.card, entry.nature, ranged].join("#");
		if (seen.has(key)) continue;
		const card = printedCard(entry);
		if (!event.filterCard(card, player, event)) continue;
		seen.add(key);
		links.push([get.type(entry.card), "", entry.card, entry.nature || null, ranged]);
	}
	return links;
}

function followerOptions(player, sources = activeCommanders(player.identity)) {
	const byFollower = new Map(sources.map(({ entry }) => [entry.follower, entry]));
	return [...byFollower.values()].filter(entry => available(entry, "recruited") || names(player).includes(entry.follower));
}

function equipFollower(player, slot, entry) {
	const current = names(player)[slot];
	if (!isSoldier(current) || current === entry.follower || !spendLimit("recruited", entry)) return;
	game.log(player, "将士兵升级为", "#g" + entry.name);
	player.reinit(current, entry.follower, false);
}

function recruitmentScores(player, slots, options) {
	const view = followerView(player, player);
	const generals = get.guozhanView(player, player);
	const remaining = generals.filter((_, slot) => !slots.includes(slot));
	const contested = game.hasPlayer(other => other !== player && other.identity === player.identity &&
		[0, 1].some(slot => !other.isUnseen(slot) && isSoldier(other["name" + (slot + 1)])));
	return options.map(entry => evaluateFollower(player, player, remaining, entry, {
		view, removed: generals[slots[0]], reserve: entry.unique && contested ? 1 : 0,
	}));
}

// Voluntary removal also triggers recruitment. A commander removed with the
// general no longer contributes an option. Forced decisions still use the menu.
export function recruitmentGain(player, slot) {
	if (!player.canRemoveCharacter()) return 0;
	const sources = activeCommanders(player.identity).filter(source =>
		source.owner !== player || source.general !== names(player)[slot]);
	const options = followerOptions(player, sources);
	return options.length ? Math.max(...recruitmentScores(player, [slot], options)) : 0;
}

async function chooseFollower(player, slots) {
	const options = followerOptions(player);
	if (!slots.length || !options.length) return;
	const scores = options.length === 1 ? [0] : recruitmentScores(player, slots, options);
	const preferred = scores.reduce((best, score, index) => score > scores[best] ? index : best, 0);
	const index =
		options.length === 1
			? 0
			: await player
					.chooseControl(options.map(entry => entry.name))
					.set("prompt", "统领：选择你的翼从")
					.set("choice", preferred)
					.forResult("index");
	const entry = options[index];
	if (!entry || !player.isIn() || !followerOptions(player).includes(entry)) return;
	for (const slot of slots.slice().reverse()) {
		equipFollower(player, slot, entry);
	}
}

function soldierSlots(player) {
	return names(player).flatMap((name, slot) => (isSoldier(name) ? [slot] : []));
}

function paymentOptions(player, card, used) {
	const candidates = printOptions(player, card, used);
	const ownPair = names(player).every((general, slot) => commanders[general]?.card === card && !player.isUnseen(slot));
	const ownOptions = ownPair ? candidates.filter(({ owner }) => owner === player) : [];
	return ownOptions.length === 2 ? ownOptions : candidates;
}

// Compare all legal source / slot pairs for this exact card. The printed
// and recruited limits are independent. A spent recruit leaves a soldier.
function paymentPlans(player, options, immediate = 0) {
	const printing = get.guozhanStrategyEnabled?.(player, "AI-19A") !== false;
	const view = followerView(player, player);
	const generals = get.guozhanView(player, player);
	const losses = generals.map((general, slot) => generalLoss(player, player, slot, general, printing));
	return options.flatMap(option => removableSlots(player, option.general).map(slot => {
		const { entry } = option;
		const retained = generals[1 - slot];
		// A printed Baima may use a Sha through Longdan only if that
		// general survives payment. It never creates a card by itself.
		const convert = printing && entry.skills.includes("gz_baima") && !view.dodges && view.attacks
			&& retained?.active.includes("gz_longdan") && get.guozhanStrategyEnabled?.(player, "AI-19B") !== false;
		const gain = available(entry, "recruited")
			? evaluateFollower(player, player, [retained], entry, {
				view: convert ? { ...view, dodges: view.attacks } : view, removed: generals[slot],
			})
			: 0;
		const loss = losses[slot];
		const score = printValue(immediate, gain, loss, entry.unique);
		return { option, slot, score, loss, gain };
	}));
}

async function payPrintCost(event, player) {
	const used = event.result.card;
	const card = used.name;
	const options = paymentOptions(player, card, used);
	const keepCommander = options.length === 2 && options.every(option => option.owner === player);
	const abort = () => {
		event.result.cancel = true;
		event.getParent()._aiexclude?.add("_gz_commander");
	};
	if (!options.length) return abort();
	const plans = paymentPlans(player, options);
	if (!plans.length) return abort();
	const best = plans.reduce((best, plan) => plan.score > best.score ? plan : best);
	const preferred = options.indexOf(best.option);
	const labels = options.map(({ general, entry }) => {
		if (keepCommander) return `保留${general === player.name1 ? "主将" : "副将"} ${get.translation(general)}`;
		return get.translation(general) + (entry.unique ? "（限一）" : "");
	});
	const index =
		options.length === 1
			? 0
			: await player.chooseControl(labels)
					.set("prompt", keepCommander ? "统领：请选择要保留的统领" : "统领：选择本次提供牌名的武将")
					.set("choice", Math.max(0, preferred)).forResult("index");
	const choice = options[index];
	if (!choice) return abort();
	const slots = removableSlots(player, choice.general);
	if (!slots.length) return abort();
	const slotValue = slot => plans.find(plan => plan.option === choice && plan.slot === slot)?.score ?? -Infinity;
	const cheaperMain = slots.length === 2 && slotValue(0) > slotValue(1);
	const slotIndex =
		slots.length === 1
			? 0
			: await player
					.chooseControl(slots.map(slot => (slot ? "副将 " : "主将 ") + get.translation(names(player)[slot])))
					.set("prompt", "统领：移除一张武将牌，视为使用【" + get.translation(card) + "】")
					.set("choice", cheaperMain ? 0 : 1)
					.forResult("index");
	const slot = slots[slotIndex];
	if (!printOptions(player, card, used).some(({ general, owner }) => general === choice.general && owner === choice.owner) || !removableSlots(player, choice.general).includes(slot)) return abort();
	if (!spendLimit("printed", choice.entry)) return abort();
	const removal = player.removeCharacter(slot);
	removal.guozhanPreferredFollower = choice.entry.follower;
	await removal;
	const cardName = get.translation(card);
	const sourceSlot = choice.owner.name2 === choice.general ? 1 : 0;
	const sourceName = get.translation(choice.general);
	const cardInfo = [used.suit ?? "none", used.number ?? "", card, used.nature ?? null];
	game.broadcastAll(function (recipient, source, slot, name, info) {
		recipient.$commanderPrintEffect(source, slot, name, info);
	}, player, choice.owner, sourceSlot, sourceName, cardInfo);
	game.log(player, "借助", "#g" + get.translation(choice.general), "的统领印出", "#y【" + cardName + "】");
}

// 仅用自己手中可实际救援的牌。不要调用 canSave，它也包含统领自身的虚拟牌。
function unspentSaves(player) {
	return player.countCards("hs", card => ["tao", "jiu"].includes(get.name(card, player)) && lib.filter.cardSavable(card, player, player));
}

// 只查明置统领和公开槽。暗槽有机会支付，不能读取其将名排除印牌。
function publicCounterspell(target) {
	return activeCommanders(target.identity).some(({ general, entry }) =>
		entry.card === "wuxie" && available(entry, "printed") && [0, 1].some(slot => {
			if (target.isUnseen(slot)) return true;
			const id = target["name" + (slot + 1)];
			return id && id !== general && !isSoldier(id) && !get.is.jun(id) && get.character(id).group !== "ye";
		}));
}

// Spending the last real peach is different from spending a spare. Count
// only a revealed, still playable follow-up by the active enemy. This is
// a risk, never a promise about their next action or another seat's hand.
function exposedAlly(viewer, source, protectedSeat, peach) {
	if (source !== _status.currentPhase || !source?.isIn() || source.isUnseen()
		|| source.identity === "unknown" || viewer.isFriendOf(source)) return false;
	const attacks = source.getKnownCards(viewer).filter(card => card.name === "sha");
	return attacks.length > 0 && game.hasPlayer(target =>
		target !== viewer && target !== protectedSeat && !target.isUnseen() && target.identity !== "unknown"
		&& viewer.isFriendOf(target) && target.hp === 1 && !target.hujia && !target.countCards("h")
		&& !target.getEquip(2) && !publicRevival(viewer, target)
		&& lib.filter.cardSavable(peach, viewer, target)
		&& attacks.some(card => source.canUse(card, target, true, true)));
}

// A real peach can replace prevention only in a narrow, single-hit
// window. Never rely on a different seat, an unknown card or a virtual save.
// _save rechecks both legality and intent after damage.
function preferPeach(event, player, ally, options) {
	if (player === ally || ally.guozhanSeatOwner !== "bot" || !player.isFriendOf(ally)
		|| player.hp <= 1 || ally.hp !== 1 || ally.hujia || _status._aozhan
		|| event.info_map.card.name !== "juedou" || event.info_map.targets?.length !== 1
		|| get.guozhanStrategyEnabled?.(player, "AI-14B") === false) return false;
	const use = event.getParent("useCard");
	if (!use || use.card !== event.info_map.card || use.player?.hasSkill("gz_luoyi_buff") || use.baseDamage > 1 || use.extraDamage > 0
		|| use.customArgs?.[ally.playerid]?.extraDamage > 0 || use.customArgs?.default?.extraDamage > 0) return false;
	const peaches = player.getCards("hs", card => savablePeach(player, ally, card)
		&& game.checkMod(card, player, ally, "unchanged", "playerEnabled", player) !== false
		&& game.checkMod(card, player, ally, "unchanged", "targetEnabled", ally) !== false);
	if (!peaches.length) return false;
	const plans = paymentPlans(player, options);
	// Compare the cheapest net sacrifice to one replaceable card. A cheap
	// slot with a valuable follower can still be better than using a peach.
	const cost = Math.min(...plans.map(plan => -plan.score));
	const followUp = peaches.length === 1 && get.guozhanStrategyEnabled?.(player, "AI-19B") !== false;
	const reserve = followUp && exposedAlly(player, use.player, ally, peaches[0]);
	const defer = Number.isFinite(cost) && cost > 3 && !reserve;
	get.guozhanRecordPrint?.(player, { version: "AI-19A", cost, defer, peaches: peaches.length,
		followUp: followUp ? "AI-19B" : null, reserve,
		plans: plans.map(({ slot, loss, gain, score }) => ({ slot, loss, gain, score })) });
	return defer;
}

function wantsToPrint(event, player, link) {
	const [, , name, nature, ranged] = link;
	if (!event || player.countCards("hs", card => get.name(card, player) === name && event.filterCard(card, player, event))) return false;
	const card = { name, isCard: true, nature: nature || undefined, guozhanPrintedRange: Boolean(ranged) };
	const options = paymentOptions(player, name, card);
	if (!options.length) return false;
	if (event.dying) {
		if (player.countCards("hs", c => lib.filter.cardSavable(c, player, event.dying))) return false;
		return isAlly(player, event.dying) && get.tag(card, "recover");
	}
	if (name === "wuxie" && event.info_map?.state > 0) {
		const { target, targets, multitargets, card: incoming, player: source } = event.info_map;
		return get.tag(incoming, "damage") && (multitargets ? targets : [target]).some(ally => {
			if (!ally || !isAlly(player, ally)) return false;
			if (protectReserve(player, ally, options.flatMap(o => removableSlots(player, o.general)))) return false;
			const saves = ally === player ? unspentSaves(player) : 0;
			if (!(ally.hp + (ally.hujia || 0) + saves <= 1 && get.effect(ally, incoming, source, player) < 0)) return false;
			if (get.guozhanStrategyEnabled?.(player, "AI-19A") === false) return true;
			try {
				return !preferPeach(event, player, ally, options);
			} catch (error) {
				get.guozhanRecordPrint?.(player, { version: "AI-19A", fallback: error.message });
				return true;
			}
		});
	}
	if (name === "shan" || event.type === "respondSha") {
		const attack = event.getParent("sha") || event.getParent();
		const damage = Math.max(1, (attack?.baseDamage || 1) + (attack?.extraDamage || 0));
		// 先用可用的实体救命牌，避免为挡一次伤害永久移除武将。
		const saves = unspentSaves(player);
		if (player.hp + (player.hujia || 0) + saves <= damage) {
			// 有心疾时，只有能留下自救将的印牌才优于失救后回复。
			if (name === "shan" && player.hasSkill("gz_han_xinji") && player.maxHp > 1) {
				return options.some(({ general }) =>
					removableSlots(player, general).some(slot => !protectsLife(player, names(player)[slot])));
			}
			return true;
		}
		return player.isLinked() && get.nature(attack?.card || {}) && game.hasPlayer(target => target !== player && target.isLinked() && isAlly(player, target) && target.hp + (target.hujia || 0) <= damage);
	}
	// 只在下方确认有击杀或压血机会时计入即时收益。保命响应不受进攻阈值限制。
	const canAnswerDuel = name === "juedou" && player.hasCard(card =>
		get.name(card, player) === "sha" && lib.filter.cardRespondable(card, player), "hs");
	const plans = paymentPlans(player, options, printAttackValue(name, canAnswerDuel));
	if (!plans.some(plan => plan.score > 0)) return false;
	if (name === "huogong") {
		const suits = new Set(player.getCards("h").filter(card => lib.filter.cardDiscardable(card, player, "huogong"))
			.map(card => get.suit(card, player)));
		const cheapSlot = plans.some(plan => plan.loss < 3.5 && plan.score > 0);
		if (suits.size < (cheapSlot ? 2 : 3)) return false;
		const view = responseView(player);
		return game.hasPlayer(target => attitudeOf(player, target) < 0 && target.hp + (target.hujia || 0) <= 1
			&& player.canUse(card, target) && get.effect(target, card, player, player) > 0
			&& (view.estimate(target, "tao", { dying: target })?.pLegal ?? 1) < 1
			&& (view.estimate(target, "wuxie")?.pLegal ?? 1) < 1
			&& !publicCounterspell(target));
	}
	if (name === "jiu") return player.hasSha() && game.hasPlayer(target =>
		!isAlly(player, target) && attitudeOf(player, target) < 0 && target.hp + (target.hujia || 0) <= 2
		&& (response(player, target, "shan")?.pLegal ?? 1) < 1 && player.canUse({ name: "sha", isCard: true }, target)
		&& get.effect(target, { name: "sha" }, player, player) > 0);
	return get.tag(card, "damage") && game.hasPlayer(target => {
		if (attitudeOf(player, target) >= 0 || target.hp + (target.hujia || 0) > 1 || !player.canUse(card, target)) return false;
		if (name === "sha" && response(player, target, "shan")?.pLegal === 1) return false;
		if (name === "juedou" && !canAnswerDuel && response(player, target, "sha", { type: "respond" })?.pLegal === 1) return false;
		return get.effect(target, card, player, player) > 0;
	});
}

function mushunDiscarded(event, player) {
	if (event.type !== "discard" || event.getlx === false) return [];
	const discarder = event.discarder || event.getParent("discard")?.discarder || event.player;
	if (discarder === player) return event.cards || [];
	return discarder && discarder !== player ? event.getl(player)?.cards2 || [] : [];
}

export const commanderSkills = {
	...xiyuanSkills,
	_gz_commander: {
		publicCounterspell,
		enable: "chooseToUse",
		ai2: () => 1,
		onChooseToUse(event) {
			if (event.type !== "respondShan" || !cardChoices(event, event.player).length) return;
			const hint = "可点「统领」印【闪】。";
			if (!event.prompt2?.includes(hint)) event.prompt2 = (event.prompt2 || "") + hint;
		},
		filter: (event, player) => cardChoices(event, player).length > 0,
		mod: {
			targetInRange(card) {
				if (card?.guozhanPrintedRange) return true;
			},
		},
		chooseButton: {
			dialog(event, player) {
				const dialog = ui.create.dialog("统领：选择要印的牌", [cardChoices(event, player), "vcard"], "hidden");
				for (const button of dialog.buttons) {
					const [, , name, nature, ranged] = button.link;
					if (ranged) {
						button.node.name.textContent = "杀·无距离";
						button.node.name.classList.add("long", "guozhan-print-ranged");
					}
					const sources = paymentOptions(player, name, { nature, guozhanPrintedRange: ranged });
					const label = ui.create.div(".guozhan-print-source", button);
					label.append("来源 ");
					for (const [index, { general }] of sources.entries()) {
						if (index) label.append("、");
						const source = document.createElement("span");
						source.textContent = get.translation(general);
						label.append(source);
					}
				}
				return dialog;
			},
			check(button) {
				const event = get.event().getParent();
				return wantsToPrint(event, get.player(), button.link) ? 1 : 0;
			},
			backup(links) {
				const viewAs = { name: links[0][2], isCard: true };
				if (links[0][3]) viewAs.nature = links[0][3];
				if (viewAs.name === "chuqibuyi") Object.assign(viewAs, printedCard(commanders.gz_hanjin_jin_simashi));
				if (links[0][4]) viewAs.guozhanPrintedRange = true;
				return {
					viewAs,
					filterCard: () => false,
					selectCard: -1,
					async precontent(event, _trigger, player) {
						await lib.skill._gz_commander.payPrintCost(event, player);
					},
				};
			},
			prompt: links => "移除一张武将牌，视为使用【" + (links[0][4] ? "杀】（无距离限制）" : get.translation(links[0][2]) + "】"),
		},
		payPrintCost,
		hiddenCard: (player, name) => printOptions(player, name).length > 0,
		ai: {
			order(_item, player) {
				const event = get.event();
				const actor = player ?? event?.player;
				return cardChoices(event, actor).some(link => wantsToPrint(event, actor, link)) ? 2 : 0;
			},
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag, type) {
				if (type === "respond") return false;
				if (tag === "save") {
					return Boolean(type && printOptions(player).some(({ entry }) => lib.filter.cardSavable(printedCard(entry), player, type)));
				}
				const cards = { respondSha: ["sha"], respondShan: ["shan"] };
				return Boolean(cards[tag]?.some(name => printOptions(player, name).length));
			},
			result: {
				player(player) {
					const event = get.event();
					return cardChoices(event, player).some(link => wantsToPrint(event, player, link)) ? 1 : 0;
				},
			},
		},
	},
	_gz_commander_recruit: {
		trigger: { player: ["showCharacterAfter", "removeCharacterAfter"] },
		forced: true,
		popup: false,
		firstDo: true,
		filter(event, player) {
			const options = followerOptions(player);
			if (!options.length) return false;
			if (event.name === "removeCharacter") {
				return !isSoldier(event.toRemove) && isSoldier(names(player)[event.num]) &&
					(!event.guozhanPreferredFollower || options.some(entry => entry.follower === event.guozhanPreferredFollower));
			}
			return event.toShow?.some(name => commanders[name]) && game.hasPlayer(target => target.identity === player.identity && soldierSlots(target).length);
		},
		async content(_event, trigger, player) {
			if (trigger.name === "removeCharacter") {
				if (trigger.guozhanPreferredFollower) {
					const preferred = followerOptions(player).find(entry => entry.follower === trigger.guozhanPreferredFollower);
					if (preferred) equipFollower(player, trigger.num, preferred);
				} else await chooseFollower(player, [trigger.num]);
				return;
			}
			const seats = game.filterPlayer(target => target.identity === player.identity && soldierSlots(target).length).sortBySeat(_status.currentPhase || player);
			for (const target of seats) {
				if (target.isIn() && target.identity === player.identity) await chooseFollower(target, soldierSlots(target));
			}
		},
	},
	gz_mushun_discard: {
		trigger: { global: ["loseAfter", "loseAsyncAfter"] },
		filter(event, player) {
			return !player.hasSkill("gz_mushun_discard_due") && !player.hasSkill("gz_mushun_discard_used") && mushunDiscarded(event, player).some(card => get.position(card, true) === "d");
		},
		async cost(event, trigger, player) {
			const cards = mushunDiscarded(trigger, player).filter(card => get.position(card, true) === "d");
			const { bool, links } = await player
				.chooseButton(["穆顺：获得其中一张牌", cards])
				.set("ai", button => get.value(button.link, get.player()) - (get.player().hp <= 1 ? 7 : 4))
				.forResult();
			event.result = { bool, cost_data: links?.[0] };
		},
		async content(event, trigger, player) {
			const card = event.cost_data;
			if (get.position(card, true) !== "d") return;
			trigger.guozhanMushunRecovered = player;
			player.addTempSkill("gz_mushun_discard_due", { global: "phaseAfter" });
			player.addTempSkill("gz_mushun_discard_used", { global: "phaseAfter" });
			await player.gain(card, "gain2");
		},
		subSkill: {
			due: {
				charlotte: true,
				mark: true,
				intro: { content: "本回合下一次符合条件的弃牌发生后，失去1点体力。" },
				trigger: { global: ["loseAfter", "loseAsyncAfter"] },
				forced: true,
				filter: (event, player) => event.guozhanMushunRecovered !== player && mushunDiscarded(event, player).length > 0,
				async content(_event, _trigger, player) {
					player.removeSkill("gz_mushun_discard_due");
					await player.loseHp();
				},
			},
			used: { charlotte: true },
		},
	},
	gz_piganlidan: {
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (event.card?.name !== "sha") return false;
			const cards = shaGifts(event);
			return cards.length > 0 && game.hasPlayer(current => current !== player && !event.targets?.includes(current));
		},
		async content(event, trigger, player) {
			const cards = shaGifts(trigger);
			if (!cards.length) return;
			const picked = await player.chooseButton(["披肝沥胆：将其中一张牌交给另一名其他角色", cards]).set("ai", button => get.value(button.link)).forResult();
			if (!picked.bool) return;
			const card = picked.links[0];
			if (!shaGifts(trigger).includes(card)) return;
			const blocked = new Set([player, ...(trigger.targets || [])]);
			const chosen = await player
				.chooseTarget("将" + get.translation(card) + "交给一名其他角色", (_card, _source, target) => !_status.event.blocked?.has(target))
				.set("blocked", blocked)
				.set("ai", target => get.guozhanAttitudeOf(get.player(), target))
				.forResult();
			if (!chosen.bool) return;
			const receiver = chosen.targets[0];
			await receiver.gain(card, "gain2");
			if (get.color(card, false) !== "red" || !receiver.isIn()) return;
			await receiver.chooseToUse({
				prompt: "披肝沥胆：你可以对" + get.translation(player) + "攻击范围内的一名角色使用一张【杀】",
				piganlidanSource: player,
				filterCard: card => get.name(card) === "sha",
				filterTarget: (card, user, target) => get.event().piganlidanSource?.inRange(target) && lib.filter.targetEnabled(card, user, target),
				ai1: card => 6 - get.value(card),
				// 陷嗣等技能先无目标选牌，再由备份技能指定出杀目标。
				ai2: target => {
					if (!target) return 1;
					const user = get.player();
					return get.effect(target, { name: "sha" }, user, user);
				},
			});
		},
	},
	gz_baima: {
		trigger: { player: ["useCard", "respond"] },
		filter(event, player) {
			if (event.card?.name !== "shan") return false;
			const other = event.respondTo?.[0];
			return other && other !== player && other.countGainableCards(player, "he") > 0;
		},
		check(event, player) {
			const source = event.respondTo[0];
			return attitudeOf(player, source) < 0 || source.hasCard(card => get.value(card, source) < 0, "e");
		},
		async content(event, trigger, player) {
			const other = trigger.respondTo[0];
			if (other?.isIn() && other.countGainableCards(player, "he")) await player.gainPlayerCard(other, "he", true);
		},
	},

	gz_huangjin_leishi: {
		trigger: { global: "damageBegin1" },
		fromHand(damage) {
			const use = damage.getParent("useCard");
			return !!use && use.card === damage.card && use.player === damage.source
				&& damage.source.hasHistory("lose", loss => (loss.getParent() === use || loss.relatedEvent === use) && loss.hs.length > 0);
		},
		filter(event, player) {
			const skill = lib.skill.gz_huangjin_leishi;
			if (!event.source || event.num <= 0 || !player.countDiscardableCards(player, "h") || skill.fromHand(event)) return false;
			const previous = game.getGlobalHistory("everything", damage =>
				damage.name === "damage" && damage.source && !damage.unreal && damage.num > 0 && !skill.fromHand(damage)
			);
			return previous[0] === event;
		},
		async cost(event, trigger, player) {
			event.result = await player.chooseToDiscard("h", get.prompt2(event.skill, trigger.player))
				.set("target", trigger.player)
				.set("ai", card => get.guozhanAttitudeOf(get.player(), get.event("target")) < 0 ? 6 - get.value(card) : 0)
				.forResult();
		},
		async content(_event, trigger, player) {
			const { color, card } = await player.judge().forResult();
			if (color === "black") trigger.num++;
			if (color === "red" && trigger.source.isIn() && ["o", "d"].includes(get.position(card, true))) {
				await trigger.source.gain(card, "gain2");
			}
		},
	},
	gz_xiliang: {
		trigger: { player: ["phaseJieshuBegin", "useCardToPlayered"] },
		direct: true,
		filter(event, player) {
			if (event.name === "phaseJieshu") return player.hasUsableCard("sha");
			return event.card?.name === "sha" && !event.target.inRange(player) && event.target.countDiscardableCards(event.target, "he") > 0;
		},
		async content(_event, trigger, player) {
			if (trigger.name === "phaseJieshu") {
				await player.chooseToUse({
					prompt: "西凉精骑：你可以使用一张【杀】",
					filterCard: card => get.name(card) === "sha",
					ai1: card => 6 - get.value(card),
					logSkill: "gz_xiliang",
				});
				return;
			}
			const go = await player.chooseBool(get.prompt("gz_xiliang", trigger.target), "令其弃置一张牌").set("ai", () => get.guozhanAttitudeOf(get.player(), get.event().getTrigger().target) < 0).forResult();
			if (!go.bool) return;
			player.logSkill("gz_xiliang", trigger.target);
			await trigger.target.chooseToDiscard("he", true, "西凉精骑：弃置一张牌");
		},
	},
	gz_xiangbing: {
		trigger: { player: ["useCardAfter", "damageEnd"] },
		forced: true,
		filter(event) {
			if (event.name === "damage") return event.hasNature("fire");
			if (event.card?.name !== "sha") return false;
			return game.hasPlayer(current => current.hasHistory("damage", evt => evt.card === event.card));
		},
		async content(_event, trigger, player) {
			if (trigger.name === "damage") {
				const card = { name: "sha", isCard: true };
				const targets = [player.getPrevious(), player.getNext()].filter(target => target && target.isIn() && target !== player && player.canUse(card, target));
				if (targets.length) await player.useCard(card, targets);
				return;
			}
			const card = { name: "nanman", isCard: true };
			const targets = game.filterPlayer(current => current.hasHistory("damage", evt => evt.card === trigger.card) && current.isIn() && player.canUse(card, current, false));
			if (targets.length) await player.useCard(card, targets);
		},
	},
	gz_bingzhou: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: (card, player, target) => target !== player && target.isIn(),
		async content(event, _trigger, player) {
			const target = event.target;
			player.storage.gz_bingzhou_dist = target;
			player.addTempSkill("gz_bingzhou_dist");
			const card = { name: "juedou", isCard: true };
			if (target.canUse(card, player, false)) await target.useCard(card, player, false);
		},
		ai: {
			order: 6,
			result: {
				player(player, target) {
					if (attitudeOf(player, target) >= 0 || !target.canUse({ name: "juedou", isCard: true }, player, false)) return 0;
					// 发动者先出杀。按修正牌名计入突袭，只读取对方公开手牌和手牌数。
					const attacks = player.countCards("hs", card => get.name(card, player) === "sha" && lib.filter.cardRespondable(card, player));
					const estimate = response(player, target, "sha", { type: "respond" });
					if (!estimate || estimate.unknown) return 0;
					const certain = Math.max(estimate.evidence.ready, Number(estimate.pLegal === 1));
					const replies = Math.ceil(estimate.expected);
					const rounds = Math.floor(attacks / (visibleSkill(player, target, "wushuang") ? 2 : 1));
					const pressure = player.hasSkill("wushuang") ? 2 : 1;
					if (rounds * pressure <= certain) return 0;
					if (rounds * pressure <= replies && (player.hp <= 1 || target.countCards("h") > rounds * pressure * 2)) return 0;
					return get.damageEffect(target, player, player) > 0 ? 2 + rounds * pressure - replies : 0;
				},
			},
		},
		subSkill: {
			dist: {
				charlotte: true,
				onremove: true,
				mod: {
					globalFrom(from, to) {
						if (to === from.storage.gz_bingzhou_dist) return -Infinity;
					},
				},
			},
		},
	},
	gz_huwei: {
		trigger: { global: "phaseEnd" },
		filter(_event, player) {
			const dealt = player.getHistory("sourceDamage").reduce((sum, evt) => sum + evt.num, 0);
			const taken = player.getHistory("damage").reduce((sum, evt) => sum + evt.num, 0);
			return dealt + taken > 1 && player.canMoveCard();
		},
		async content(_event, _trigger, player) {
			await player.moveCard();
		},
	},
	gz_niujin: {
		trigger: { global: "phaseJieshuBegin" },
		filter(event, player) {
			return event.player.isFriendOf(player) && player.countCards("hs") > 0;
		},
		async content(event, _trigger, player) {
			const used = [];
			player.addTempSkill("gz_niujin_kill", { global: "phaseAfter" });
			player.storage.gz_niujin_used = used;
			player.addTempSkill("gz_niujin_limit");
			for (let step = 0; step < 3; step++) {
				const result = await player.chooseToUse("牛金：你可以使用一张牌（基本、锦囊、装备每种类别至多一张）").forResult();
				if (!result?.bool) break;
				const type = get.type2(result.card || result.cards?.[0]);
				if (type) used.push(type);
			}
			player.removeSkill("gz_niujin_limit");
		},
		subSkill: {
			limit: {
				charlotte: true,
				mod: {
					cardEnabled(card, player) {
						if (player.storage.gz_niujin_used?.includes(get.type2(card))) return false;
					},
				},
			},
			kill: {
				charlotte: true,
				trigger: { source: "dieAfter" },
				forced: true,
				filter(event) {
					return Boolean(event.getParent("gz_niujin", true));
				},
				async content(_event, _trigger, player) {
					await player.draw(3);
				},
			},
		},
	},
	gz_jinfan: {
		trigger: { global: "loseAfter" },
		filter(event, player) {
			if (event.type !== "discard") return false;
			const discarder = event.discarder || event.getParent("discard")?.player;
			if (discarder !== player) return false;
			return (event.cards || []).some(card => {
				const color = get.color(card);
				return color && color !== "none" && !player.getStorage("gz_jinfan_used").includes(color);
			});
		},
		async content(_event, trigger, player) {
			const colors = [...new Set(trigger.cards.map(card => get.color(card)).filter(color => color && color !== "none" && !player.getStorage("gz_jinfan_used").includes(color)))];
			const color = colors[0];
			if (!color || !player.countCards("he", card => get.color(card) === color)) return;
			const result = await player.chooseToDiscard("he", `锦帆军：你可以弃置一张${get.translation(color)}牌，然后摸两张牌`, card => get.color(card) === get.event().requiredColor).set("requiredColor", color).set("ai", card => 6 - get.value(card)).forResult();
			if (!result.bool) return;
			player.addTempSkill("gz_jinfan_used");
			player.markAuto("gz_jinfan_used", [color]);
			await player.draw(2);
		},
		subSkill: { used: { charlotte: true, onremove: true } },
	},
	gz_qua: {
		usable: 1,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			const history = player.getHistory("useCard");
			const previous = history[history.indexOf(event) - 1];
			if (!previous) return false;
			const now = event.targets || [];
			const before = previous.targets || [];
			if (now.length === before.length && now.every(target => before.includes(target))) return false;
			return now.some(target => before.includes(target));
		},
		async content(_event, trigger, player) {
			const history = player.getHistory("useCard");
			const previous = history[history.indexOf(trigger) - 1];
			const shared = (trigger.targets || []).filter(target => previous.targets?.includes(target) && target.isIn());
			for (const target of shared) await target.damage();
		},
	},
	gz_bazhen: {
		round: 1,
		trigger: { global: "phaseUseBegin" },
		filter: event => event.player.isIn() && game.hasPlayer(current => current.canUse({ name: "diaohulishan" }, event.player, false) || true),
		async content(_event, trigger, player) {
			const card = { name: "diaohulishan", isCard: true };
			const actor = trigger.player;
			// 选目标回调会在客机上执行，虚拟牌随事件传输。
			const chosen = await player
				.chooseTarget("八阵兵：是否视为使用【调虎离山】？", [1, 2], (_card, source, target) => source.canUse(get.event().bazhenCard, target, false))
				.set("bazhenCard", card)
				.set("ai", target => {
					const { player, bazhenCard } = get.event();
					return get.effect(target, bazhenCard, player, player);
				})
				.forResult();
			if (!chosen.bool || !actor?.isIn()) return;
			const use = player.useCard(card, chosen.targets).set("skill", "gz_bazhen");
			actor.addTempSkill("gz_bazhen_wuxie", (event, _owner, name) => name === "useCardAfter" && event === use);
			await use;
		},
		subSkill: {
			wuxie: {
				charlotte: true,
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: card => card.name === "sha",
				viewAs: { name: "wuxie" },
				viewAsFilter: player => player.countCards("hs", { name: "sha" }),
				prompt: "将【杀】当【无懈可击】使用",
				check: card => 7 - get.value(card),
			},
		},
	},
	_gz_commander_badge: {
		trigger: {
			player: ["showCharacterAfter", "hideCharacterAfter", "removeCharacterAfter", "changeCharacterAfter", "dieAfter"],
			global: "gameStart",
		},
		forced: true,
		silent: true,
		forceDie: true,
		filter: (_event, player) => Boolean(shownCommanderEntries(player).length) !== player.hasSkill("gz_commander_badge"),
		async content(_event, _trigger, player) {
			if (shownCommanderEntries(player).length) player.addSkill("gz_commander_badge");
			else player.removeSkill("gz_commander_badge");
		},
	},
	gz_commander_badge: {
		charlotte: true,
		mark: true,
		intro: {
			content(_storage, player) {
				return shownCommanderEntries(player).map(entry =>
					`${entry.unique ? "偏将（限一）" : "翼从"}：${entry.name}｜【${entry.cardName}】`
				).join("<br>");
			},
		},
	},
};

function shaGifts(event) {
	const cards = [];
	for (const card of event.cards || []) {
		if (["o", "d"].includes(get.position(card, true))) cards.push(card);
	}
	for (const evt of game.getGlobalHistory("everything")) {
		if (["useCard", "respond"].includes(evt.name) && event.targets.includes(evt.player) && evt.card?.name === "shan" && evt.respondTo?.[1] === event.card) {
			for (const card of evt.cards || []) {
				if (["o", "d"].includes(get.position(card, true))) cards.push(card);
			}
		}
	}
	return cards;
}

function shownCommanderEntries(player) {
	if (!player.isIn() || !guozhanCommandersEnabled(get.guozhanPoolSettings())) return [];
	return [0, 1].flatMap(slot => {
		if (player.isUnseen(slot)) return [];
		const entry = commanders[player["name" + (slot + 1)]];
		return entry ? [entry] : [];
	});
}
