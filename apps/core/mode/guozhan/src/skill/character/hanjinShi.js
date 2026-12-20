import { game, get, lib, ui, _status } from "noname";

const followerPool = () => Object.keys(lib.character).filter(name => name.startsWith("gz_shibing_") && !game.hasPlayer(current => current.name1 === name || current.name2 === name));

/** @type {Record<string, Skill>} */
export default {
	gz_hj_xunxun: {
		trigger: { player: "drawBegin" },
		filter: (_event, player) => !player.hasHistory("draw"),
		async content(_event, _trigger, player) {
			const inside = _status.currentPhase === player;
			const num = inside ? 4 : 2;
			const result = await player.chooseToGuanxing(num).set("prompt", inside ? "恂恂：卜算四张，其中两张须置于牌堆底" : "恂恂：卜算两张").forResult();
			if (inside && result?.moved?.[1] && result.moved[1].length < 2 && result.moved[0]?.length) {
				const extra = result.moved[0].splice(0, 2 - result.moved[1].length);
				result.moved[1].unshift(...extra);
			}
		},
	},
	gz_hj_qianxi: {
		trigger: { player: "phaseZhunbeiBegin" },
		async content(_event, _trigger, player) {
			await player.draw();
			const discarded = await player.chooseToDiscard("he", true, "潜袭：弃置一张牌").forResult();
			const card = discarded.cards?.[0];
			if (!card) return;
			const result = await player.chooseTarget("潜袭：令距离1的角色不能使用或打出该颜色的手牌", (_card, source, target) => get.distance(source, target) === 1).forResult();
			const target = result.targets?.[0];
			if (!target) return;
			target.storage.gz_hj_qianxi_color = get.color(card, player);
			target.addTempSkill("gz_hj_qianxi_block");
		},
		subSkill: {
			block: {
				charlotte: true,
				onremove: true,
				mark: true,
				intro: { content: storage => `不能使用或打出${get.translation(storage)}手牌` },
				mod: {
					cardEnabled(card, player) {
						if (get.position(card) === "h" && get.color(card, player) === player.storage.gz_hj_qianxi_color) return false;
					},
					cardRespondable(card, player) {
						if (get.position(card) === "h" && get.color(card, player) === player.storage.gz_hj_qianxi_color) return false;
					},
				},
			},
		},
	},
	gz_hj_guixiu: {
		trigger: { player: ["showCharacterAfter", "phaseJieshuBegin"] },
		forced: true,
		filter(event, player) {
			if (event.name === "phaseJieshu") return !player.isDamaged();
			return event.toShow?.some(name => get.character(name)?.skills?.includes("gz_hj_guixiu"));
		},
		async content(_event, _trigger, player) {
			await player.draw(2);
		},
	},
	gz_hj_yongjue: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, _player, target) => target.isIn(),
		async content(event, _trigger, player) {
			const slot = player.name1 && get.character(player.name1)?.skills?.includes("gz_hj_yongjue") ? 0 : 1;
			await player.removeCharacter(slot);
			event.target.addMark("gz_hj_perfect", 1);
			event.target.addSkill("gz_hj_cunsi");
		},
		ai: { order: 1, result: { target: 1 } },
	},
	gz_hj_cunsi: {
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (event.card?.name === "sha" && _status.currentPhase === player) return player.getRoundHistory("useSkill", evt => evt.skill === "gz_hj_cunsi_sha").length === 0;
			if (event.card?.name === "tao" && _status.currentPhase !== player) return player.getRoundHistory("useSkill", evt => evt.skill === "gz_hj_cunsi_tao").length === 0;
			return false;
		},
		async content(_event, trigger, player) {
			player.logSkill(trigger.card.name === "sha" ? "gz_hj_cunsi_sha" : "gz_hj_cunsi_tao");
			const cards = (trigger.cards || []).filter(card => get.position(card, true) === "d");
			if (cards.length) await player.gain(cards, "gain2");
		},
	},
	gz_hj_hunshang: {
		viceSkill: true,
		init(player) {
			if (player.checkViceSkill("gz_hj_hunshang") && !player.storage.gz_hj_hunshang_hp) {
				player.storage.gz_hj_hunshang_hp = true;
				player.removeMaxHp();
			}
		},
		trigger: { player: "phaseZhunbeiBegin" },
		filter: (_event, player) => player.hp === 1,
		forced: true,
		async content(_event, _trigger, player) {
			player.addTempSkill("yinghun");
			player.addTempSkill("gz_yingzi");
		},
	},
	gz_hj_fenming: {
		enable: "phaseUse",
		filter: (_event, player) => !player.storage.gz_hj_fenming_link || !player.storage.gz_hj_fenming_discard,
		chooseButton: {
			dialog() {
				return ui.create.dialog("奋命", [["横置角色", "弃置横置角色的牌"], "textbutton"]);
			},
			filter(button, player) {
				if (button.link === "横置角色") return !player.storage.gz_hj_fenming_link;
				return !player.storage.gz_hj_fenming_discard && player.isLinked();
			},
			check: () => 1,
			backup(links, player) {
				player.storage.gz_hj_fenming_choice = links[0];
				return { async content(_event, _trigger, actor) { await lib.skill.gz_hj_fenming.settle(actor); } };
			},
			prompt: () => "奋命",
		},
		async settle(player) {
			if (player.storage.gz_hj_fenming_choice === "横置角色") {
				player.storage.gz_hj_fenming_link = true;
				const limit = Math.max(1, player.getDamagedHp());
				const result = await player.chooseTarget([1, limit], "奋命：横置至多" + limit + "名角色").forResult();
				for (const target of result.targets || []) if (!target.isLinked()) await target.link(true);
				if (!player.isLinked()) await player.link(true);
			} else {
				player.storage.gz_hj_fenming_discard = true;
				for (const target of game.filterPlayer(current => current.isLinked()).sortBySeat()) {
					if (target.countCards("he")) await player.discardPlayerCard(target, "he", true);
				}
			}
			player.addTempSkill("gz_hj_fenming_clear", "phaseUseAfter");
		},
		subSkill: { clear: { charlotte: true, onremove(player) { delete player.storage.gz_hj_fenming_link; delete player.storage.gz_hj_fenming_discard; } } },
		ai: { order: 7 },
	},
	gz_hj_duanxie: {
		trigger: { player: "linkAfter" },
		forced: true,
		filter: (event, player) => event.player === player && !player.isLinked(),
		async content(_event, _trigger, player) {
			await player.draw(_status.currentPhase === player ? 2 : 1);
		},
	},
	gz_hj_chuanxin: {
		trigger: { source: "damageBegin1" },
		filter(event, player) {
			return ["sha", "juedou"].includes(event.card?.name) && (player.storage.gz_hj_followers || []).length < 2;
		},
		async content(_event, trigger, player) {
			const pool = followerPool();
			const shown = pool.slice(0, 3);
			if (!shown.length) {
				trigger.num++;
				return;
			}
			const result = await player.chooseButton(true, ["穿心：选择一种翼从", shown.map(name => [name, get.translation(name)])]).forResult();
			const name = result.links?.[0];
			const accept = await trigger.player.chooseBool(`穿心：是否将副将变更为${get.translation(name)}？否则伤害+1。`).forResult("bool");
			if (accept && trigger.player.name2) {
				await trigger.player.reinit(trigger.player.name2, name, false);
				return;
			}
			trigger.num++;
			player.markAuto("gz_hj_followers", [name]);
		},
	},
	gz_hj_longfei: {
		zhenfa: "inline",
		global: "gz_hj_longfei_share",
	},
	gz_hj_longfei_share: {
		mod: {
			cardEnabled(card, player) {
				const owner = game.findPlayer(current => current.hasSkill("gz_hj_longfei") && current !== player && current.inline(player));
				if (!owner) return;
			},
		},
	},
	gz_hj_lierong: {
		enable: "phaseUse",
		usable: 1,
		async content(_event, _trigger, player) {
			await player.loseHp();
			const bonus = player.getDamagedHp();
			player.storage.gz_hj_lierong_range = bonus;
			player.addTempSkill("gz_hj_lierong_range");
			await player.chooseUseTarget({ name: "sha", nature: "fire", isCard: true }, "烈戎：视为使用火【杀】");
		},
		subSkill: {
			range: {
				charlotte: true,
				onremove: true,
				mod: { attackRange: (player, range) => range + (player.storage.gz_hj_lierong_range || 0) },
			},
		},
		ai: { order: 6, result: { player: 1 } },
	},
	gz_hj_qinbian: {
		trigger: { player: "phaseJieshuBegin" },
		filter: (_event, player) => player.countCards("h"),
		async content(_event, _trigger, player) {
			const targets = game.filterPlayer(current => current !== player && player.inRange(current));
			if (!targets.length) return;
			const farthest = targets.sort((a, b) => get.distance(player, b) - get.distance(player, a))[0];
			await player.chooseToUse({ name: "zhujinqiyuan" }, farthest).set("filterCard", true).set("prompt", "勤边：将一张手牌当【逐近弃远】使用");
		},
	},
	gz_hj_miluan: {
		usable: 1,
		trigger: { player: "useCardToPlayered" },
		filter: event => event.isFirstTarget && event.targets?.length === 1 && event.target !== event.player,
		async content(_event, trigger, player) {
			const extra = Math.min(2, game.countPlayer(current => current !== trigger.target && !trigger.targets.includes(current)));
			if (!extra) return;
			const result = await player.chooseTarget([1, extra], `弭乱：额外指定至多${extra}名目标`, (_card, _player, target) => target !== trigger.target && !trigger.targets.includes(target) && lib.filter.targetEnabled2(trigger.card, player, target)).forResult();
			for (const target of result.targets || []) trigger.getParent().targets.add(target);
		},
	},
	gz_hj_huihua: {
		trigger: { player: "phaseJieshuBegin" },
		async content(_event, _trigger, player) {
			const groups = [...new Set(game.filterPlayer(current => current.identity && !["unknown", "ye"].includes(current.identity)).map(current => current.identity))];
			if (!groups.length) return;
			const control = await player.chooseControl(groups).set("prompt", "惠化：选择一个势力").forResult("control");
			const members = game.filterPlayer(current => current.identity === control);
			const covered = members.every(current => player.hasHistory("useCard", event => event.targets?.includes(current)));
			if (!covered) return;
			const choice = await player.chooseControl("摸牌", "弃牌").set("prompt", "惠化：令该势力各摸一张或各弃一张手牌").forResult("control");
			for (const current of members.sortBySeat()) {
				if (choice === "摸牌") await current.draw();
				else if (current.countCards("h")) await current.chooseToDiscard("h", true);
			}
		},
	},
	gz_hj_zongrong: {
		mod: {
			targetInRange(card, player, target) {
				if (target.isLinked()) return true;
			},
			cardUsableTarget(card, player, target) {
				if (target.isLinked()) return true;
			},
		},
	},
	gz_hj_chuanzheng: {
		limited: true,
		enable: "phaseUse",
		async content(_event, _trigger, player) {
			player.awakenSkill("gz_hj_chuanzheng");
			if (player.name2) await player.removeCharacter(1);
			player.addSkill("gz_hj_xianjie");
			player.addTempSkill("gz_hj_chuanzheng_reward");
		},
		subSkill: {
			reward: {
				charlotte: true,
				trigger: { source: "dieAfter" },
				forced: true,
				async content(_event, _trigger, player) {
					await player.draw(3);
				},
			},
		},
		ai: { order: 1, result: { player: 1 } },
	},
	gz_hj_xianjie: {
		enable: "chooseToUse",
		filterCard: card => !get.tag(card, "damage"),
		viewAs: { name: "tiesuo" },
		position: "hes",
		prompt: "将一张非伤害牌当【铁索连环】使用",
		ai: { order: 6 },
	},
	gz_hj_wuxin: {
		trigger: { player: ["addToExpansionAfter", "loseAfter"] },
		filter(event, player) {
			const cards = event.cards || event.getl?.(player)?.cards2 || [];
			return cards.some(card => card.hasGaintag?.("huangjintianbingfu") || player.getExpansions("huangjintianbingfu").length === 0);
		},
		async content(_event, _trigger, player) {
			const num = game.countPlayer(current => current.isMajor());
			if (num > 0) await player.chooseToGuanxing(num).set("prompt", "悟心：卜算");
		},
	},
	gz_qingzhou: {
		enable: "phaseUse",
		usable: 1,
		filterTarget(_card, _player, target) {
			const min = Math.min(...game.filterPlayer().map(current => current.countCards("h")));
			return target.countCards("h") === min;
		},
		async content(event, _trigger, player) {
			const target = event.target;
			const control = target.countCards("h") ? await target.chooseControl("弃置手牌", "受到伤害").set("prompt", "青州精锐").forResult("control") : "受到伤害";
			if (control === "弃置手牌") await target.chooseToDiscard("h", true);
			else await target.damage(player);
		},
		ai: { order: 6, result: { target: -1 } },
	},
	gz_lujiang: {
		enable: "phaseUse",
		filter(event, player) {
			const owners = game.countPlayer(current => current.hasSkill("gz_lujiang"));
			return (player.getStat("skill")?.gz_lujiang || 0) < owners;
		},
		async content(_event, _trigger, player) {
			const equips = player.countCards("e");
			const hands = player.countCards("h");
			if (hands > equips) {
				await player.chooseToDiscard("h", hands - equips, true);
				player.addTempSkill("gz_lujiang_sha", "phaseUseAfter");
				player.addMark("gz_lujiang_sha", 1, false);
			} else if (hands < equips) await player.draw(equips - hands);
		},
		subSkill: {
			sha: {
				charlotte: true,
				onremove: true,
				mod: { cardUsable: (card, player, num) => card.name === "sha" ? num + player.countMark("gz_lujiang_sha") : undefined },
			},
		},
		ai: { order: 5, result: { player: 1 } },
	},
	gz_leishi: {
		trigger: { global: "damageBegin1" },
		filter(event) {
			const fromHand = evt => {
				const use = evt.getParent("useCard");
				return !!(use && use.cards?.length);
			};
			if (fromHand(event)) return false;
			return !game.getGlobalHistory("everything", evt => evt.name === "damage" && evt !== event && !fromHand(evt)).length;
		},
		async content(_event, trigger, player) {
			const paid = await player.chooseToDiscard("h", "黄巾雷使：弃置一张手牌并判定").forResult();
			if (!paid?.bool) return;
			const judge = await player.judge(card => get.color(card) === "black" ? 2 : -1).forResult();
			if (get.color(judge) === "black") trigger.num++;
			else if (trigger.player.isIn() && get.position(judge, true) === "d") await trigger.player.gain(judge, "gain2");
		},
	},
};
