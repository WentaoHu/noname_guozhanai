import { lib, game, Game, ui, get, ai, _status } from "noname";
import { showYexingsContent, chooseCharacterContent, chooseCharacterOLContent } from "./content.js";

export class GameGuozhan extends Game {
	playCardAudio(card, sex) {
		// 国战独立库暂无这些牌的男女声。桃的回复音效由体力回复事件播放。
		const name = typeof card === "string" ? card : card.name;
		if (["tao", "zhaoshu", "dinglanyemingzhu", "gz_dangguzhihuo"].includes(name)) return;
		// Equipment with no corresponding voice still uses the normal equip/weapon effect.
		if (lib.card[name]?.type === "equip" && lib.card[name].audio === false) return;
		return super.playCardAudio(card, sex);
	}

	registerGuozhanCharacter(name, character) {
		lib.character[name] = character;
		const base = name.slice(3);
		if (name.startsWith("gz_shibing")) {
			// 普通士兵和翼从都没有独立阵亡语音，禁止回退到去掉 gz_ 的角色名。
			character.dieAudios = ["false"];
		} else if (!lib.translate["#" + name + ":die"] && !character.dieAudios?.length) {
			const list = lib.character[base]?.dieAudios;
			character.dieAudios = list?.length ? list : [base];
		}
		if (!lib.translate[name]) {
			lib.translate[name] = lib.translate[base];
		}
	}

	/**
	 * 不确定是干啥的，反正恒返回真
	 *
	 * @returns {boolean}
	 */
	canReplaceViewpoint() {
		return true;
	}

	/**
	 * 当野心家未明置主将，且场上只剩副将所属阵容时，野心家可明置主将，并进行”拉拢人心“
	 *
	 * 详情请参阅规则集
	 *
	 * @returns {GameEvent}
	 */
	showYexings() {
		const next = game.createEvent("showYexings", false);

		// 如果已存在展示野心的野心家，则不做处理
		// @ts-expect-error 祖宗之法就是这么写的
		if (_status.showYexings) {
			next.setContent(async () => {
				return;
			});

			return next;
		}

		// @ts-expect-error 祖宗之法就是这么写的
		_status.showYexings = true;
		next.setContent(showYexingsContent);

		return next;
	}

	/** Draw without replacement, reserving a legal pair for each remaining seat. */
	getCharacterChoice(list, num, seats = 1) {
		const limit = Math.min(num || 7, Math.max(2, Math.floor(list.length / seats)));
		const remainingSeats = seats - 1;
		const candidate = list.slice();
		for (let attempt = 0; attempt < 12; attempt++) {
			candidate.randomSort();
			const choice = candidate.slice(0, limit);
			if (!get.guozhanLegalPairs(choice).length) continue;
			const remaining = candidate.slice(limit);
			if (remainingSeats && get.guozhanReservePairs(remaining, remainingSeats).length < remainingSeats) continue;
			list.removeArray(choice);
			return choice;
		}

		// Tight or unusual pools can make a valid split hard to find by shuffling alone.
		const pairs = get.guozhanReservePairs(candidate, seats);
		if (pairs.length < seats) return [];
		const [pair, ...reserved] = pairs;
		const used = new Set([...pair, ...reserved.flat()]);
		const extras = candidate.filter(name => !used.has(name)).slice(0, limit - pair.length);
		const choice = [...pair, ...extras].randomSort();
		list.removeArray(choice);
		return choice;
	}

	/**
	 * 联机时获取当前玩家的信息
	 *
	 * @returns {Record<string, { identity: string, shown?: number }>} - 玩家信息的对象
	 */
	getState() {
		/** @type {Record<string, { identity: string, shown?: number }>} */
		const state = {};
		for (const playerId in lib.playerOL) {
			var player = lib.playerOL[playerId];
			state[playerId] = {
				identity: player.identity,
				//group:player.group,
				shown: player.ai.shown,
			};
		}
		return state;
	}

	/**
	 * 联机时更新玩家信息
	 *
	 * @param {Record<string, { identity: string, shown?: number }>} state - 玩家信息的对象
	 */
	updateState(state) {
		for (const playerId in state) {
			const player = lib.playerOL[playerId];
			if (player) {
				player.identity = state[playerId].identity;
				//player.group=state[i].group;
				player.ai.shown = state[playerId].shown;
			}
		}
	}

	/**
	 * 联机时获取当前房间的信息
	 *
	 * @param {Dialog} uiintro
	 */
	getRoomInfo(uiintro) {
		var num, last;
		if (lib.configOL.initshow_draw == "off") {
			num = "关闭";
		} else {
			num = { mark: "标记", draw: "摸牌" }[lib.configOL.initshow_draw];
		}
		uiintro.add('<div class="text chat">群雄割据：' + (lib.configOL.separatism ? "开启" : "关闭"));
		uiintro.add('<div class="text chat">超过四个势力时随机保留四个</div>');
		uiintro.add('<div class="text chat">首亮奖励：' + num);
		uiintro.add('<div class="text chat">珠联璧合：' + (lib.configOL.zhulian ? "开启" : "关闭"));
		uiintro.add('<div class="text chat">出牌时限：' + lib.configOL.choose_timeout + "秒");
		uiintro.add('<div class="text chat">国战牌堆：' + (lib.configOL.guozhanpile ? "开启" : "关闭"));
		uiintro.add('<div class="text chat">鏖战模式：' + (lib.configOL.aozhan ? "开启" : "关闭"));
		last = uiintro.add('<div class="text chat">观看下家副将：' + (lib.configOL.viewnext ? "开启" : "关闭"));

		// @ts-expect-error 祖宗之法就是这么写的
		last.style.paddingBottom = "8px";
	}

	/**
	 * 为当前对局增加战绩记录
	 *
	 * @param {Boolean} bool - 当前对局是否胜利
	 */
	async addRecord(bool) {
		if (typeof bool !== "boolean") {
			return;
		}

		const data = lib.config.gameRecord.guozhan.data;

		const identity = game.me.identity;
		if (!data[identity]) {
			data[identity] = [0, 0];
		}

		if (bool) {
			++data[identity][0];
		} else {
			++data[identity][1];
		}

		/// 构建战绩记录字符串
		let group = [...lib.group, "ye"];
		// 过滤神和外服势力，以及没有战绩的势力
		group = group.filter(group => group !== "shen" && group !== "western" && data[group]);
		// 将战绩记录转换为字符串
		const strs = group.map(id => {
			const name = get.translation(`${id}2`);
			const [win, lose] = data[id];

			return `${name}: ${win}胜 ${lose}负`;
		});
		const str = strs.join("<br />");

		lib.config.gameRecord.guozhan.str = `${str}<br />`;

		await game.promises.saveConfig("gameRecord", lib.config.gameRecord);
	}

	/**
	 * 获取某名玩家可能的势力列表
	 *
	 * @param {Player} player - 玩家
	 * @returns {Record<string, string>} - 势力及其对应的名称
	 */
	getIdentityList(player) {
		// @ts-expect-error 祖宗之法就是这么写的
		if (!player.isUnseen()) {
			return;
		}
		// @ts-expect-error 祖宗之法就是这么写的
		if (player === game.me) {
			return;
		}

		let list = {
			wei: "魏",
			shu: "蜀",
			wu: "吴",
			qun: "群",
			jin: "晋",
			han: "汉",
			ye: "野",
			unknown: "猜",
		};
		const maxPlayer = (_status.separatism ? Math.max(get.population() / 2 - 1, 1) : get.population() / 2);
		const active = get.guozhanActiveFactions();
		for (const group of Object.keys(list)) {
			if (group === "ye" || group === "unknown") continue;
			if (!active.includes(group) || (get.population(group) >= maxPlayer && !game.hasPlayer(current => {
				return get.is.jun(current) && current.identity == group;
			}))) {
				// @ts-expect-error 祖宗之法就是这么写的
				delete list[group];
			}
		}
		return list;
	}

	/**
	 * @param {string[]} list
	 */
	getIdentityList2(list) {
		for (var i in list) {
			switch (i) {
				case "unknown":
					list[i] = "未知";
					break;
				case "ye":
					list[i] = "野心家";
					break;
				case "qun":
					list[i] += "雄";
					break;
				case "key":
					list[i] = "Key";
					break;
				case "jin":
				case "han":
					list[i] += "朝";
					break;
				default:
					list[i] += "国";
			}
		}
	}

	/**
	 * 获取当前对局对应录像的名称
	 *
	 * @returns {[name: string, situation: string]}
	 */
	getVideoName() {
		var str = get.translation(game.me.name1) + "/" + get.translation(game.me.name2);
		// @ts-expect-error 祖宗之法就是这么写的
		var str2 = _status.separatism
			? get.modetrans({
					mode: lib.config.mode,
					separatism: true,
				})
			: get.cnNumber(parseInt(get.config("player_number"))) + "人" + get.translation(lib.config.mode);
		if (game.me.identity == "ye") {
			str2 += " - 野心家";
		}
		return [str, str2];
	}

	/**
	 * 显示所有玩家的身份
	 *
	 * @param {boolean} started
	 */
	showIdentity(started) {
		if (game.phaseNumber == 0 && !started) {
			return;
		}
		for (var i = 0; i < game.players.length; i++) {
			game.players[i].showCharacter(2, false);
		}
	}

	/**
	 * > ?
	 */
	tryResult() {
		var map = {},
			sides = [],
			pmap = _status.connectMode ? lib.playerOL : game.playerMap,
			hiddens = [];
		for (var i of game.players) {
			if (i.identity == "unknown") {
				hiddens.push(i);
				continue;
			}
			var added = false;
			for (var j of sides) {
				// @ts-expect-error 祖宗之法就是这么写的
				if (i.isFriendOf(pmap[j])) {
					added = true;
					map[j].push(i);
					break;
				}
			}
			if (!added) {
				map[i.playerid] = [i];
				sides.push(i.playerid);
			}
		}
		if (!sides.length) {
			return;
		} else if (sides.length > 1) {
			if (!hiddens.length && sides.length == 2) {
				if (
					map[sides[0]].length == 1 &&
					!map[sides[1]].filter(function (i) {
						return i.identity != "ye" && i.isUnseen(0);
					}).length
				) {
					map[sides[0]][0].showGiveup();
				}
				if (
					map[sides[1]].length == 1 &&
					!map[sides[0]].filter(function (i) {
						return i.identity != "ye" && i.isUnseen(0);
					}).length
				) {
					map[sides[1]][0].showGiveup();
				}
			}
		} else {
			var isYe = function (player) {
				return player.identity != "ye" && lib.character[player.name1][1] == "ye";
			};
			if (!hiddens.length) {
				if (map[sides[0]].length > 1) {
					// @ts-expect-error 祖宗之法就是这么写的
					for (var i of map[sides[0]]) {
						if (isYe(i)) {
							// @ts-expect-error 祖宗之法就是这么写的
							game.showYexings();
							return;
						}
					}
				}
				broadcastAll(function (id) {
					// @ts-expect-error 祖宗之法就是这么写的
					game.winner_id = id;
				}, sides[0]);
				// @ts-expect-error 祖宗之法就是这么写的
				game.checkResult();
			} else {
				var identity = map[sides[0]][0].identity;
				if (identity == "ye") {
					return;
				}
				// @ts-expect-error 祖宗之法就是这么写的
				for (var i of map[sides[0]]) {
					if (isYe(i)) {
						return;
					}
				}
				for (var ind = 0; ind < hiddens.length; ind++) {
					var current = hiddens[ind];
					// @ts-expect-error 祖宗之法就是这么写的
					if (isYe(current) || current.getGuozhanGroup(2) != identity || !current.wontYe(null, ind + 1)) {
						return;
					}
				}
				broadcastAll(function (id) {
					// @ts-expect-error 祖宗之法就是这么写的
					game.winner_id = id;
				}, sides[0]);
				// @ts-expect-error 祖宗之法就是这么写的
				game.checkResult();
			}
		}
	}

	/**
	 * 检查游戏结果
	 */
	checkResult() {
		// @ts-expect-error 祖宗之法就是这么写的
		_status.overing = true;
		// @ts-expect-error 祖宗之法就是这么写的
		var me = game.me._trueMe || game.me;
		for (var i = 0; i < game.players.length; i++) {
			game.players[i].showCharacter(2);
		}
		// @ts-expect-error 祖宗之法就是这么写的
		var winner = (_status.connectMode ? lib.playerOL : game.playerMap)[game.winner_id];
		game.over(winner && winner.isFriendOf(me) ? true : false);
		// @ts-expect-error 祖宗之法就是这么写的
		game.showIdentity();
	}

	/**
	 * > ?
	 * @param {Player} player
	 * @returns {boolean}
	 */
	checkOnlineResult(player) {
		// @ts-expect-error 祖宗之法就是这么写的
		var winner = lib.playerOL[game.winner_id];
		return winner && winner.isFriendOf(game.me);
	}

	chooseCharacter() {
		const next = game.createEvent("chooseCharacter");

		next.set("showConfig", true);
		next.set("addPlayer", true);
		next.set("ai", check);
		next.setContent(chooseCharacterContent);

		return next;

		/**
		 * @param {Player} player
		 * @param {string[]} list
		 * @param {string[]} [back]
		 * @returns
		 */
		function check(player, list, back) {
			if (_status.brawl && _status.brawl.chooseCharacterAi) {
				if (_status.brawl.chooseCharacterAi(player, list, back) !== false) {
					return;
				}
			}
			const pair = get.guozhanRandomChoice(list);
			if (pair) {
				const mainx = pair[0],
					vicex = pair[1];
				player.init(mainx, vicex, false);
				const selectGroup = ["ye", ...lib.selectGroup];
				// @ts-expect-error 祖宗之法就是这么写的
				if (get.guozhanDoubleGroups(mainx)) {
					// @ts-expect-error 祖宗之法就是这么写的
					if (selectGroup.includes(lib.character[vicex][1])) {
						// @ts-expect-error 祖宗之法就是这么写的
						player.trueIdentity = get.guozhanDoubleGroups(mainx).randomGet();
					} else if (!get.guozhanDoubleGroups(vicex)) {
						player.trueIdentity = lib.character[vicex][1];
					}
					// @ts-expect-error 祖宗之法就是这么写的
					else if (get.guozhanDoubleGroups(mainx).removeArray(get.guozhanDoubleGroups(vicex)).length == 0 || get.guozhanDoubleGroups(vicex).removeArray(get.guozhanDoubleGroups(mainx)).length == 0) {
						// @ts-expect-error 祖宗之法就是这么写的
						player.trueIdentity = get.guozhanDoubleGroups(vicex)
							// @ts-expect-error 祖宗之法就是这么写的
							.filter(group => get.guozhanDoubleGroups(mainx).includes(group))
							.randomGet();
					}
					// @ts-expect-error 祖宗之法就是这么写的
					else {
						player.trueIdentity = get.guozhanDoubleGroups(mainx).find(group => get.guozhanDoubleGroups(vicex).includes(group));
					}
					// @ts-expect-error 祖宗之法就是这么写的
				} else if (selectGroup.includes(lib.character[mainx][1]) && get.guozhanDoubleGroups(vicex)) {
					player.trueIdentity = get.guozhanDoubleGroups(vicex).randomGet();
				}
				if (back) {
					list.remove(player.name1);
					list.remove(player.name2);
					for (var i = 0; i < list.length; i++) {
						back.push(list[i]);
					}
				}
				return;
			}
		}
	}

	chooseCharacterOL() {
		var next = game.createEvent("chooseCharacter");
		next.setContent(chooseCharacterOLContent);
		return next;
	}

	/**
	 * 类型兼容版本
	 *
	 * @param {string} type
	 * @param {Player?} player
	 * @param {any} [content]
	 * @returns
	 */
	// @ts-expect-error 祖宗之法就是这么写的
	addVideo(type, player, content) {
		// @ts-expect-error 祖宗之法就是这么写的
		return super.addVideo(type, player, content);
	}
}

/**
 * `Game#broadcast`的类型兼容版本
 *
 * 未来或许会移动到别的地方，但目前先直接放国战里
 *
 * @template {(...args: any[]) => unknown} T
 * @param {T} func
 * @param {Parameters<T>} args
 */
export function broadcast(func, ...args) {
	// @ts-expect-error 类型就是这么写的
	return game.broadcast(func, ...args);
}

/**
 * `Game#broadcastAll`的类型兼容版本
 *
 * 未来或许会移动到别的地方，但目前先直接放国战里
 *
 * @template {(...args: any[]) => unknown} T
 * @param {T} func
 * @param {Parameters<T>} args
 */
export function broadcastAll(func, ...args) {
	// @ts-expect-error 类型就是这么写的
	return game.broadcastAll(func, ...args);
}
