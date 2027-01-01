// @ts-nocheck

import { lib, game, ui, get, Get, ai, _status } from "noname";
import { attitudeOf } from "../ai/queries.js";
import { adjust, reserve } from "../ai/planner/reserve.js";
import { plannedOrder, plannedTarget } from "../ai/planner/index.js";
import { reveal, control } from "../ai/strategy/revealBoard.js";
import { doublePressure } from "../ai/knowledge/index.js";
import { saveScore } from "../ai/strategy/team.js";
import { board, evaluate, counterIntent } from "../ai/strategy/board.js";
import { belief, hasEvidence, rememberGroup, viewedGroup } from "../ai/strategy/identity.js";
import { guozhanBaseScore, guozhanRating } from "../info/baseRank.js";
import { getCommanderInfo } from "../commanders.js";
import { continuousRank, currentStrength, general, pairValue, removalCost } from "../ai/draft/value.js";
import { draftHealth, isDraftChoice, scoreDraftPairs, selectDraftPair } from "../ai/draft/selection.js";
import { showYexingsContent, chooseCharacterContent, chooseCharacterOLContent } from "./content.js";

import {
	guozhanFactions, readGuozhanPoolSettings, guozhanFactionEnabled, guozhanPackMembership,
	guozhanCharacterFactions, guozhanCharacterEnabled, guozhanRosterCharacterVisible,
} from "../pool.js";

let assessing = false;

export class GetGuozhan extends Get {
	// 联机选择只传函数源码。由执行选择的一端使用本地查询与原观察者。
	guozhanAttitudeOf(observer, target) {
		return attitudeOf(observer, target);
	}

	guozhanLogPlayerName(player) {
		if (!player.name1 || !player.name2 || player.isUnseen(2)) return this.translation(player);
		return `${this.translation(player.name1)}／${this.translation(player.name2)}`;
	}

	guozhanReveal(player, options, context) {
		return reveal(player, options, context);
	}

	guozhanRevealControl(player, context) {
		return control(player, context);
	}

	guozhanLockedRevealSlots(player) {
		if (player.hasSkillTag("nomingzhi", false, null, true)) return [];
		const slots = [0, 1].filter(i => {
			const name = player["name" + (i + 1)];
			return name && player.isUnseen(i)
				&& get.character(name, 3)?.some(skill => get.is.locked(skill))
				&& game.checkMod(player, name, "unchanged", "guozhanRevealEnabled", player) !== false;
		});
		if (slots.length === 2) slots.push(2);
		return slots;
	}

	guozhanLockedReveal(player) {
		return reveal(player, [-1, ...this.guozhanLockedRevealSlots(player)], { voluntary: true, random: () => 0 }).score;
	}

	guozhanDingjunCanTarget(source, recipient, target) {
		return target !== source && target !== recipient
			&& this.inpileVCardList(link => link[2] === "sha")
				.some(link => recipient.canUse({ name: "sha", nature: link[3], isCard: true }, target));
	}

	guozhanDoublePressure(player, target, name) {
		return doublePressure(player, target, name);
	}

	guozhanRating(id) {
		return guozhanRating(id);
	}

	guozhanCommanderInfo(name) {
		return getCommanderInfo(name);
	}

	guozhanShaQuotaExempt(card, player, event = _status.event) {
		if (card?.name !== "sha" || get.mode() !== "guozhan") return false;
		if (event?.type === "chooseToUse_button") event = event.getParent();
		// Only the phase's own card-selection prompt spends the normal Sha quota.
		const phase = event?.getParent();
		return event?.name !== "chooseToUse" || event.type !== "phase" || event.player !== player
			|| phase?.name !== "phaseUse" || phase.player !== player;
	}

	/**
	 * > ?.?
	 *
	 * @param {*} source
	 * @param {*} junling
	 * @param {*} performer
	 * @param {*} targets
	 * @param {*} viewer
	 * @returns
	 */
	junlingEffect(source, junling, performer, targets, viewer) {
		var att1 = get.attitude(viewer, source),
			att2 = get.attitude(viewer, performer);
		var eff1 = 0,
			eff2 = 0;
		switch (junling) {
			case "junling1":
				if (
					!targets.length &&
					game.countPlayer(function (current) {
						return get.damageEffect(viewer, current, viewer) > 0;
					})
				) {
					eff1 = 2;
				} else {
					if (get.damageEffect(targets[0], performer, source) >= 0) {
						eff1 = 2;
					} else {
						eff1 = -2;
					}
					if (get.damageEffect(targets[0], source, performer) >= 0) {
						eff2 = 2;
					} else {
						eff2 = -2;
					}
				}
				break;
			case "junling2":
				if (performer.countCards("he")) {
					eff1 = 1;
					eff2 = 0;
				} else {
					eff1 = 2;
					eff2 = -1;
				}
				break;
			case "junling3":
				if (performer.hp == 1 && !performer.hasSkillTag("save", true)) {
					eff2 = -5;
				} else {
					if (performer == viewer) {
						if (performer.hasSkillTag("maihp", true)) {
							eff2 = 3;
						} else {
							eff2 = -2;
						}
					} else {
						if (performer.hasSkillTag("maihp", false)) {
							eff2 = 3;
						} else {
							eff2 = -2;
						}
					}
				}
				break;
			case "junling4":
				eff1 = 0;
				eff2 = -2;
				break;
			case "junling5":
				var td = performer.isTurnedOver();
				if (td) {
					if (performer == viewer) {
						// @ts-expect-error 祖宗之法就是这么写的
						if (_status.currentPhase == performer && performer.hasSkill("jushou")) {
							eff2 = -3;
						} else {
							eff2 = 3;
						}
					} else {
						eff2 = 3;
					}
				} else {
					if (performer == viewer) {
						if (performer.hasSkillTag("noturn", true)) {
							eff2 = 0;
						} else {
							eff2 = -3;
						}
					} else {
						if (performer.hasSkillTag("noturn", false)) {
							eff2 = 0;
						} else {
							eff2 = -3;
						}
					}
				}
				break;
			case "junling6":
				if (performer.countCards("h") > 1) {
					eff2 += 1 - performer.countCards("h");
				}
				if (performer.countCards("e") > 1) {
					eff2 += 1 - performer.countCards("e");
				}
				break;
		}
		return Math.sign(att1) * eff1 + Math.sign(att2) * eff2;
	}

	/**
	 * > ??.?
	 *
	 * @param {string} name1
	 * @param {string} name2
	 * @returns {boolean}
	 */
	guozhanReverse(name1, name2) {
		if (get.guozhanDoubleGroups(name2)) {
			return false;
		}
		if (["gz_xunyou", "gz_lvfan", "gz_liubei"].includes(name2)) {
			return true;
		}
		if (name1 == "gz_re_xushu") {
			return true;
		}
		if (["gz_sunce", "gz_jiangwei"].includes(name1)) {
			return name2 == "gz_zhoutai" || lib.character[name2][2] % 2 == 1;
		}
		return false;
	}

	/** 普通公开武将的静态基础分，未覆盖时返回 null。 */
	guozhanBaseScore(id) {
		return guozhanBaseScore(id);
	}

	/**
	 * 获取武将的等级
	 *
	 * @param {string} name
	 * @param {Player} player
	 * @returns
	 */
	guozhanRank(name, player) {
		if (name.indexOf("gz_shibing") == 0) {
			return -1;
		}
		if (name.indexOf("gz_jun_") == 0) {
			return 7;
		}
		if (player && lib.character[name]?.[3]?.some(skill => lib.skill?.[skill]?.limited && player.awakenedSkills?.includes(skill))) {
			// Legacy callers lack a viewer. Only use the supplied ID and spent abilities.
			const skills = lib.character[name][3];
			const spent = skills.filter(skill => lib.skill?.[skill]?.limited && player.awakenedSkills.includes(skill));
			return Math.round(get.guozhanRank(name) * (skills.length - spent.length) / skills.length);
		}
		if (_status._aozhan) {
			for (var i in lib.aozhanRank) {
				if (lib.aozhanRank[i].includes(name)) {
					return parseInt(i);
				}
			}
		}
		for (var i in lib.guozhanRank) {
			if (lib.guozhanRank[i].includes(name)) {
				return parseInt(i);
			}
		}
		return 0;
	}

	/**
	 * 判断两个国战武将能否组成一组。
	 *
	 * @param {string} name1
	 * @param {string} name2
	 * @returns {boolean}
	 */
	guozhanCanChoosePair(name1, name2) {
		// @ts-expect-error 祖宗之法就是这么写的
		if (_status.separatism) {
			return true;
		}
		const group1 = lib.character[name1][1];
		const group2 = lib.character[name2][1];
		// @ts-expect-error 祖宗之法就是这么写的
		const doublex = get.guozhanDoubleGroups(name1);
		if (doublex) {
			// @ts-expect-error 祖宗之法就是这么写的
			const double = get.guozhanDoubleGroups(name2);
			if (double) {
				return doublex.some(group => double.includes(group));
			}
			return doublex.includes(group2) || lib.selectGroup.includes(group2);
		}
		if (group1 == "ye" || lib.selectGroup.includes(group1)) {
			return group2 != "ye";
		}
		// @ts-expect-error 祖宗之法就是这么写的
		const double = get.guozhanDoubleGroups(name2);
		if (double) {
			return double.includes(group1);
		}
		return group1 == group2 || lib.selectGroup.includes(group2);
	}

	/**
	 * 获取国战武将组合的主副将顺序。
	 *
	 * @param {string} name1
	 * @param {string} name2
	 * @returns {[string, string] | null}
	 */
	guozhanGetOrderedPair(name1, name2) {
		if (!get.guozhanCanChoosePair(name1, name2) && !get.guozhanCanChoosePair(name2, name1)) {
			return null;
		}
		let mainx = name1,
			vicex = name2;
		if (!get.guozhanCanChoosePair(mainx, vicex) || (get.guozhanCanChoosePair(vicex, mainx) && get.guozhanReverse(mainx, vicex))) {
			mainx = name2;
			vicex = name1;
		}
		return [mainx, vicex];
	}

	// Ordinary estimates use AI-01B directly. Special tables keep their
	// priority, including explicit zero for an unknown edition.
	guozhanBaseRank(id) {
		const score = get.guozhanBaseScore(id);
		if (id.startsWith("gz_shibing")) return lib.character[id]?.[3]?.length ? 2 : 0;
		const special = _status._aozhan && Object.keys(lib.aozhanRank ?? {}).find(rank => lib.aozhanRank[rank].includes(id));
		return special ? Number(special) : score == null ? get.guozhanRank(id) : continuousRank(score);
	}

	guozhanGeneral(id, slot, player, base = get.guozhanBaseRank(id)) {
		const info = lib.character[id];
		const skills = info?.skills ?? info?.[3] ?? [];
		return general(id, skills, base, slot, player ? skill =>
			!!player.disabledSkills?.[skill]?.length ||
			(lib.skill?.[skill]?.limited && player.awakenedSkills?.includes(skill)) ||
			(Array.isArray(player.skills) && !player.skills.includes(skill) && !player.isUnseen(slot))
			: undefined);
	}

	guozhanView(player, viewer) {
		return [0, 1].map(slot => {
			if (!player || (viewer !== player && player.isUnseen(slot))) return null;
			const id = player["name" + (slot + 1)];
			return id ? get.guozhanGeneral(id, slot, player) : null;
		});
	}

	guozhanRemovalCost(player, slot, viewer) {
		const view = get.guozhanView(player, viewer);
		// Fixed prior only for a forced decision about an unknown slot.
		return view[slot] ? removalCost(view, slot) : 5;
	}

	guozhanReplacementValue(player, slot, id, viewer) {
		const view = get.guozhanView(player, viewer);
		view[slot] = get.guozhanGeneral(id, slot);
		return removalCost(view, slot);
	}

	guozhanPairSynergy(name1, name2) {
		if (get.guozhanBaseScore(name1) != null && get.guozhanBaseScore(name2) != null) {
			return pairValue([get.guozhanGeneral(name1, 0), get.guozhanGeneral(name2, 1)]);
		}
		// Archived pairs only.
		const pair = [name1, name2].sort().join("|");
		const synergy = {
			// 鬼才可辅助屯田判定，提升攒田稳定性。
			// 纳蛮回收打出的杀，咆哮能把杀资源转化为爆发。
			["gz_maliang|gz_zhangfei"]: 4,
			// 屯江/兴祚类过牌配合晋势力的高资源转化。
			// 族父母子组合，递牌和爆发窗口更稳定。
			// 灭吴线，承流和转战都依赖持续输出与装备/牌差滚动。
			// 灵梦要求珠联璧合，给小额可见组合收益。
			// 应势借队友出牌，顺服提供额外爆发入口。
			// 伤势过牌配合防御/回复类晋将，低血线更容易屯资源。
			// 图射高过牌配合立牧自保，是野心家里最强的单人爆发线。
			["gz_jsrg_liuyan|gz_yl_yuanshu"]: 3,
			// 无常收益与利驭输出互相抬高，兼具过牌和杀伤。
			["gz_pot_weiyan|gz_sb_lvbu"]: 2,
		};
		return synergy[pair] || 0;
	}

	// 主副将、托管和联机只可声明本局开放的势力。单一选项由 group 直接确定。
	guozhanDoubleGroups(name) {
		const groups = get.is.double(name, true);
		if (!groups || !_status.guozhanActiveFactions) return groups;
		const choices = groups.filter(group => !guozhanFactions.includes(group) || _status.guozhanActiveFactions.includes(group));
		return choices.length > 1 ? choices : false;
	}

	guozhanPoolSettings() {
		return _status.guozhanPoolSettings || (_status.connectMode
			? (lib.configOL.guozhanPool || {})
			: readGuozhanPoolSettings(false));
	}

	guozhanEnabledCharacters({ includeJun = false, ignoreAI = false } = {}) {
		const online = _status.connectMode;
		const settings = get.guozhanPoolSettings();
		const core = "mode_guozhan";
		const guozhanPacks = [...new Set([core, ...lib.characterGuozhanFilter, ...Object.keys(lib.characterPack).filter(pack => pack.startsWith("mode_extension_"))])];
		const available = new Set(guozhanPacks.filter(pack => !online || lib.configOL.characterPack?.includes(pack) || (!lib.configOL.characterPack && pack === core)));
		const individualBans = online ? lib.configOL.banned || [] : lib.config.guozhan_banned || [];
		const membership = guozhanPackMembership(lib.characterSort[core]);
		const packs = new Map();
		for (const pack of guozhanPacks) {
			for (const name of Object.keys(lib.characterPack[pack] || {})) {
				if (!packs.has(name)) packs.set(name, []);
				packs.get(name).push(pack);
			}
		}
		return Object.keys(lib.character).filter(name => {
			const info = lib.character[name];
			if (name.startsWith("gz_shibing") || (!includeJun && get.is.jun(name)) || individualBans.includes(name)
				|| info.hasHiddenSkill || lib.filter.characterDisabled(name, undefined, ...(ignoreAI ? ["ignoreForibidden"] : []))) return false;
			const memberPacks = packs.get(name);
			if (memberPacks) {
				return memberPacks.some(pack => available.has(pack) && guozhanCharacterEnabled(settings, name, info,
					pack === core ? membership[name] || "guozhan_other" : pack, _status.mode));
			}
			return !online && get.config("onlyguozhan") === false && guozhanCharacterEnabled(settings, name, info, undefined, _status.mode);
		});
	}

	guozhanActiveFactions() {
		return _status.guozhanActiveFactions || guozhanFactions.filter(group => guozhanFactionEnabled(get.guozhanPoolSettings(), group, _status.mode));
	}

	guozhanYexinjiaPool() {
		return _status.guozhanYexinjiaPool ??= get.guozhanEnabledCharacters()
			.filter(name => lib.character[name].group === "ye").randomGets(2);
	}

	guozhanPrepareChoicePool(list) {
		const active = get.guozhanActiveFactions();
		const wild = get.guozhanYexinjiaPool();
		return list.filter(name => {
			const info = lib.character[name];
			if (!guozhanRosterCharacterVisible(info, name)) return false;
			if (info.group === "ye") return wild.includes(name);
			return guozhanCharacterFactions(info).some(group => !guozhanFactions.includes(group) || active.includes(group));
		});
	}

	guozhanReservePairs(names, count, active) {
		if (count === 0) return [];
		const allowed = name => guozhanCharacterFactions(lib.character[name]).filter(group => !active || !guozhanFactions.includes(group) || active.includes(group));
		const groups = new Map(names.map(name => [name, allowed(name)]));
		const free = [...names].filter(name => groups.get(name).length);
		const wildcard = group => group === "ye" || lib.selectGroup.includes(group);
		const compatible = (a, b) => !active
			? get.guozhanCanChoosePair(a, b) || get.guozhanCanChoosePair(b, a)
			: _status.separatism || groups.get(a).some(first => groups.get(b).some(second =>
			(first === second && first !== "ye") || (first !== "ye" && wildcard(second)) || (second !== "ye" && wildcard(first))
		));
		const pairs = [];
		while (free.length >= 2 && pairs.length < count) {
			const options = free.map(name => [name, free.filter(other => other !== name && compatible(name, other))])
				.filter(([, partners]) => partners.length)
				.sort((a, b) => a[1].length - b[1].length);
			if (!options.length) break;
			const [name, partners] = options[0];
			const partner = options.find(([candidate]) => partners.includes(candidate))[0];
			pairs.push([name, partner]);
			free.remove(name);
			free.remove(partner);
		}
		return pairs;
	}

	guozhanChoiceHint() {
		const hints = [];
		const bannedGroups = _status.guozhanBannedFactions || [];
		if (bannedGroups.length) {
			hints.push(`本局随机禁用势力：${bannedGroups.map(group => get.translation(group)).join("、")}`);
		}
		const yexinjiaPool = get.guozhanYexinjiaPool();
		if (yexinjiaPool.length) {
			hints.push(`可用野心家${yexinjiaPool.length}人：${yexinjiaPool.map(name => get.translation(name)).join("，")}`);
		}
		return hints;
	}

	/**
	 * 获取某名角色在公开信息下可见的武将等级。
	 *
	 * @param {Player} player
	 * @returns {number}
	 */
	guozhanVisibleRank(player) {
		return currentStrength(get.guozhanView(player));
	}

	// Store only a faction implied by the cards actually shown in the dialog.
	// Seeing a hand, a multi-faction card or a possible wild deputy is ambiguous.
	guozhanRecordView(viewer, target, names, deputy) {
		if (_status.separatism || !target.isUnseen()) return;
		const active = get.guozhanActiveFactions();
		if (deputy && get.guozhanPoolSettings().wild) return;
		let choices = active;
		for (const name of names) {
			const info = lib.character[name];
			if (!info || info.group === "ye") return;
			const options = guozhanCharacterFactions(info);
			if (!lib.selectGroup.includes(info.group)) choices = choices.filter(group => options.includes(group));
		}
		if (choices.length === 1) rememberGroup(viewer, target, choices[0]);
	}

	guozhanKnownGroup(from, target) {
		if (!target) return "unknown";
		if (from === target) return target.identity !== "unknown" ? target.identity : target.getGuozhanGroup(2);
		if (!target.isUnseen()) return target.identity;
		const group = viewedGroup(from, target);
		return group && get.guozhanActiveFactions().includes(group) && target.wontYe(group) ? group : "unknown";
	}

	guozhanBelief(from, target) {
		const groups = get.guozhanActiveFactions();
		return belief(from, target, get.guozhanPoolSettings().wild ? [...groups, "ye"] : groups,
			game.phaseNumber, get.guozhanKnownGroup(from, target));
	}

	guozhanPublicGroup(from, target) {
		const known = get.guozhanKnownGroup(from, target);
		if (known !== "unknown" || !hasEvidence(from, target)) return known;
		return get.guozhanBelief(from, target).group;
	}

	// AI only. Hidden partners cannot satisfy a rule's isFriendOf check.
	guozhanLikelyAlly(viewer, target) {
		if (viewer === target || (!target.isUnseen() && viewer.isFriendOf(target))) return true;
		const group = get.guozhanPublicGroup(viewer, target);
		return group !== "unknown" && group !== "ye" && group === get.guozhanPublicGroup(viewer, viewer);
	}

	guozhanCampThreat(from, group) {
		if (group === "ye") {
			const { rows, camps } = board(from);
			return Math.max(0, ...game.players.filter(p => p.identity === "ye").map(p => camps.get(rows.get(p).side)?.power ?? 0));
		}
		return board(from).camps.get(group)?.power ?? 0;
	}

	guozhanThreat(from, target) {
		if (!target || target === from) return 0;
		return board(from, target).goal?.threat ?? 0;
	}

	guozhanCounterIntent(viewer, source, target, card, state) {
		try {
			if (card.name === "guohe" && state === 1 && viewer === target && viewer.hp > 1 &&
				!source.isUnseen() && !get.guozhanLikelyAlly(viewer, source) && !viewer.countCards("ej") &&
				viewer.countCards("h") === 3 && viewer.countCards("h","wuxie") &&
				get.guozhanStrategyEnabled?.(viewer,"AI-17B") !== false) {
				const pair = reserve(viewer, viewer.getCards("h","tiesuo")[0], "counter");
				if (pair?.cost > 0) {
					get.guozhanRecordReserve?.(viewer, pair);
					return 2;
				}
			}
			const result = counterIntent(viewer, source, target, card, state);
			if (result) get.guozhanRecordIntent?.(viewer, result);
			return result?.score;
		} catch (error) {
			get.guozhanRecordIntent?.(viewer, { fallback: String(error) });
		}
	}

	guozhanSaveScore(player, target, card) {
		try {
			const score = saveScore(player, target, card);
			get.guozhanRecordSave?.(player, target, { score });
			return score;
		} catch (error) {
			get.guozhanRecordSave?.(player, target, { fallback: String(error) });
		}
	}

	guozhanFocus(from, target, action = {}) {
		if (!target || from === target || assessing) return null;
		assessing = true;
		try {
			const result = evaluate(from, target, action);
			if (result) get.guozhanRecordFocus?.(from, target, result);
			return result;
		} catch (error) {
			get.guozhanRecordFocus?.(from, target, { fallback: String(error) });
			return null;
		} finally {
			assessing = false;
		}
	}

	guozhanFocusScore(from, target, action = {}) {
		return get.guozhanFocus(from, target, action)?.score ?? action.engine ?? 0;
	}

	// Skill callbacks with an explicit, already legal Sha (including virtual
	// attacks with their own range rules). Never turn a veto into a bonus.
	guozhanAttackScore(from, target, card = { name: "sha", isCard: true }) {
		const engine = get.effect(target, card, from, from);
		return engine > 0 ? get.guozhanFocusScore(from, target, { card, engine }) : engine;
	}

	cacheOrder(item, candidates) {
		const score = plannedOrder(item, candidates, c => super.cacheOrder(c));
		const e = _status.event;
		return e?.name === "chooseToUse" && e.type === "phase" && !e.skill && !e.forced && e.getParent()?.name === "phaseUse"
			? adjust(e.player, item, "play", score) : score;
	}

	unuseful(card) {
		const score = -get.useful(card);
		const e = _status.event;
		return e?.name === "chooseToDiscard" && e.getParent()?.name === "phaseDiscard"
			? adjust(e.player, card, "discard", score) : score;
	}

	order(item, player) {
		const score = super.order(item, player);
		const e = _status.event;
		return e?.name === "chooseToRespond" && e.toRespond && !e.skill && item?.name === "sha" &&
			["nanman","juedou"].includes(e.getParent()?.name) ? adjust(e.player, item, "respond", score) : score;
	}

	// Default chooseToUse target callback. Ranking calls pass the candidates
	// array as argument two. Keep explicit effect queries and linked damage intact.
	cacheEffectUse(target, card, player, viewer, link) {
		const engine = super.cacheEffectUse(target, card, player, viewer, link);
		if (!target || link || player || viewer || (card && !Array.isArray(card))) return engine;
		const event = _status.event;
		if (event?.name !== "chooseToUse" || (event.skill && !get.info(event.skill)?.viewAs)) return engine;
		const attack = get.card();
		const score = engine > 0 && (attack?.name === "sha" || attack?.name === "lebu")
			? get.guozhanFocusScore(event.player, target, { engine, card: attack }) : engine;
		return plannedTarget(event, target, score);
	}

	guozhanLegalPairs(list) {
		const pairs = [];
		for (let i = 0; i < list.length - 1; i++) {
			for (let j = i + 1; j < list.length; j++) {
				const pair = get.guozhanGetOrderedPair(list[i], list[j]);
				if (pair) pairs.push(pair);
			}
		}
		return pairs;
	}

	guozhanRandomChoice(list, random) {
		const pairs = get.guozhanLegalPairs(list);
		if (!pairs.length) return undefined;
		return random ? pairs[Math.floor(random() * pairs.length)] : pairs.randomGet();
	}

	guozhanDraftRules() {
		const active = get.guozhanActiveFactions();
		return {
			eligible: name => {
				const info = lib.character[name];
				return !!info && guozhanRosterCharacterVisible(info, name)
					&& guozhanCharacterFactions(info).some(group => !guozhanFactions.includes(group) || active.includes(group));
			},
			canChoose: (main, deputy) => get.guozhanCanChoosePair(main, deputy),
			preferredOrder: (a, b) => get.guozhanGetOrderedPair(a, b),
			rank: name => get.guozhanBaseRank(name),
			general: (id, slot, base) => get.guozhanGeneral(id, slot, null, base),
			synergy: (a, b) => get.guozhanPairSynergy(a, b),
			health: (main, deputy) => draftHealth(lib.character[main], lib.character[deputy],
				"pingjun",
				lib.element.player.getInitialMaxHpBonus.call(null, main, deputy)),
			perfectPair: (main, deputy) => lib.element.player.perfectPair.call({ name1: main, name2: deputy }),
			randomFallback: (names, random) => get.guozhanRandomChoice(names, random),
		};
	}

	guozhanDraftOptions(list, onInvalid) {
		return scoreDraftPairs(list, get.guozhanDraftRules(), onInvalid);
	}

	guozhanDraftChoiceValid(list, selected) {
		return isDraftChoice(list, selected, get.guozhanDraftRules());
	}

	guozhanSelectDraftPair(list, options) {
		return selectDraftPair(list, get.guozhanDraftRules(), {
			// Keep candidate IDs out of general console diagnostics; tests can inject
			// an observer to capture exact invalid scores without leaking other seats.
			onInvalid: ({ reason }) => console.warn("[guozhan AI-01]", reason),
			...options,
		});
	}

	/**
	 * > ?.??
	 *
	 * @param {Player} from
	 * @param {Player} to
	 * @param {number} difficulty
	 * @param {string} toidentity
	 * @returns
	 */
	realAttitude(from, to, difficulty, toidentity) {
		if (toidentity === "unknown") return 0;
		const own = get.guozhanPublicGroup(from, from);
		if ((own === toidentity && own !== "ye") || (!to.isUnseen() && from.isFriendOf(to))) return 4 + difficulty;
		const goal = board(from, to).goal;
		return Number.isFinite(goal?.hostility) ? -goal.hostility : -3;
	}

	/**
	 * > ??.??
	 *
	 * @param {Player} from
	 * @param {Player} to
	 * @returns
	 */
	rawAttitude(from, to) {
		const hidden = to.isUnseen();
		if (hidden && game.players.length === 2) return -5;
		const privateInfo = hidden && from !== to && get.guozhanKnownGroup(from, to) !== "unknown";
		if (_status.currentPhase === from && from.ai.tempIgnore?.includes(to) && hidden && !privateInfo) return 0;
		const difficulty = to === game.me ? (2 - get.difficulty()) * 1.5 : 0;
		if (from === to || (!hidden && from.isFriendOf(to))) return 5 + difficulty;
		const fid = get.guozhanPublicGroup(from, from);
		const estimate = hidden && !privateInfo && hasEvidence(from, to) ? get.guozhanBelief(from, to) : null;
		const tid = estimate?.group ?? get.guozhanKnownGroup(from, to);
		if (tid === "unknown") {
			// E[min(0, U - 0.6)] = -0.18. Weak evidence may soften suspicion
			// but cannot make a stranger an ally.
			const probabilities = estimate?.probabilities;
			const shift = fid !== "ye" && probabilities?.[fid] != null
				? probabilities[fid] - 1 / Object.keys(probabilities).length : 0;
			return Math.min(0, -0.18 + shift) + difficulty;
		}
		if (fid !== "ye" && fid === tid) return (5 + difficulty) * (estimate?.confidence ?? 1);
		const att = get.realAttitude(from, to, difficulty, tid);
		if (privateInfo) return att;
		if (estimate) return att * estimate.confidence;
		if (to.ai.shown >= 0.5) return att * to.ai.shown;

		// Keep the original low-exposure branches, replacing random draws by
		// their expectations. Re-evaluate immediately when the board changes.
		if (to.ai.shown === 0) {
			const unseen = game.players.filter(p => p !== from && p.isUnseen()).length;
			if (unseen >= game.players.length / 2 && att >= 0) return 0;
			return -0.125 + difficulty;
		}
		if (to.ai.shown >= 0.2) {
			if (att > 2) return 0.125 + difficulty;
			return att >= 0 ? 0 : -0.245 + difficulty;
		}
		if (att > 2) return 0.045 + difficulty;
		return (att >= 0 ? -0.045 : -0.125) + difficulty;
	}
}
