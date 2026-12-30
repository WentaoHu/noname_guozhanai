import { startKnowledge } from "./ai/knowledge/index.js";
import { installHanjinAdaptation } from "./card/hanjinEquipment.js";
import { buildGuozhanHanjinDeck, isHanjinDeck } from "./info/hanjinPile.js";
import { lib, game, ui, get, ai, _status } from "noname";
import { broadcastAll } from "./patch/game.js";
import { replayGeneralSwap } from "./generalSwap.js";
import { guozhanFactions, guozhanCharacterFactions } from "./pool.js";

/**
 * @type {ContentFuncByAll}
 */
export const start = async (event, trigger, player) => {
	// 首先检查是否在播放录像
	const playback = localStorage.getItem(lib.configprefix + "playback");

	// 如果有录像信息，则尝试播放录像
	if (playback) {
		ui.create.me();
		ui.arena.style.display = "none";
		ui.system.style.display = "none";

		_status.playback = playback;
		localStorage.removeItem(lib.configprefix + "playback");

		// 读取录像信息
		// @ts-expect-error type error
		const store = lib.db.transaction(["video"], "readwrite").objectStore("video");
		store.get(parseInt(playback)).onsuccess = function (e) {
			if (e.target.result) {
				game.playVideoContent(e.target.result.video);
			} else {
				alert("播放失败：找不到录像");
				game.reload();
			}
		};

		// 录像或许需要对乱斗模式进行特殊的处理
		_status.mode = get.config("guozhan_mode");
		if (_status.brawl && _status.brawl.submode) {
			_status.mode = _status.brawl.submode;
		}
		if (get.config("separatism")) {
			// @ts-expect-error 祖宗之法就是这么写的
			_status.separatism = true;
		}

		return;
	}

	// 如果没有录像信息，则根据是否在联机模式进行不同的处理
	if (_status.connectMode) {
		// 等待玩家加入
		// @ts-expect-error 祖宗之法就是这么写的
		await game.waitForPlayer();

		// 获取当前模式的配置
		let mode = lib.configOL.guozhan_mode;
		_status.mode = mode;

		// 如果当前模式不在可选列表中，则默认为normal
		if (!["normal", "yingbian", "old", "hanjin", "hanjin_shibei"].includes(mode)) {
			_status.mode = mode = "normal";
		}

		if (lib.configOL.separatism) {
			// @ts-expect-error 祖宗之法就是这么写的
			_status.separatism = true;
		}


		// 决定当前模式下的牌堆
		switch (_status.mode) {
			case "hanjin_shibei":
			case "hanjin":
				// Actual pile is built after the final round factions are known.
				lib.card.list = [];
				delete lib.translate.shuiyanqijunx_info_guozhan;
				break;
			case "old":
				// @ts-expect-error 祖宗之法就是这么写的
				lib.card.list = lib.guozhanPile_old.slice(0);
				break;
			case "yingbian":
				// @ts-expect-error 祖宗之法就是这么写的
				lib.card.list = lib.guozhanPile_yingbian.slice(0);
				delete lib.translate.shuiyanqijunx_info_guozhan;
				break;
			default:
				// @ts-expect-error 祖宗之法就是这么写的
				lib.card.list = lib.guozhanPile.slice(0);
				break;
		}

		applyEquipmentSettings();
		// @ts-expect-error 祖宗之法就是这么写的
		game.fixedPile = true;

		// 向其他玩家广播当前模式
		broadcastAll(
			(mode, separatism) => {
				_status.mode = mode;
				if (separatism) {
					// @ts-expect-error 祖宗之法就是这么写的
					_status.separatism = true;
				}
				// @ts-expect-error 祖宗之法就是这么写的
				const pack = lib.characterPack.mode_guozhan;
				if (mode == "hanjin" || mode == "hanjin_shibei") delete lib.translate.shuiyanqijunx_info_guozhan;
				if (mode == "yingbian") {
					delete lib.translate.shuiyanqijunx_info_guozhan;
					// @ts-expect-error 祖宗之法就是这么写的
					const pack2 = lib.yingbian_guozhan;
					for (const i in pack2) {
						pack[i] = pack2[i];
					}
				}
				for (let i = 0; i < game.players.length; ++i) {
					game.players[i].node.name.hide();
					game.players[i].node.name2.hide();
				}
				for (const character in pack) {
					game.registerGuozhanCharacter(character, pack[character]);
				}
				const shenInGuozhan = _status.connectMode ? lib.configOL.shenInGuozhan : get.config("shenInGuozhan");
				for (const character in lib.character) {
					if (shenInGuozhan && lib.selectGroup.includes(lib.character[character][1])) {
						continue;
					}
					if (lib.character[character].groupInGuozhan) {
						lib.character[character].group = lib.character[character].groupInGuozhan;
					}
				}
				//lib.characterReplace={};
			},
			_status.mode,
			// @ts-expect-error 祖宗之法就是这么写的
			_status.separatism
		);

		if (!await prepareGuozhanPool(Number(lib.configOL.number))) return;

		await game.randomMapOL();
	} else {
		// 获取当前模式的配置
		let mode = get.config("guozhan_mode");
		_status.mode = mode;

		// 如果当前模式不在可选列表中，则默认为normal
		if (!["normal", "yingbian", "old", "free", "hanjin", "hanjin_shibei"].includes(mode)) {
			_status.mode = mode = "normal";
		}

		// 决定当前模式下的牌堆
		switch (_status.mode) {
			case "hanjin_shibei":
			case "hanjin":
				// Actual pile is built after the final round factions are known.
				lib.card.list = [];
				delete lib.translate.shuiyanqijunx_info_guozhan;
				break;
			case "old":
				// @ts-expect-error 祖宗之法就是这么写的
				lib.card.list = lib.guozhanPile_old.slice(0);
				break;
			case "yingbian": {
				// @ts-expect-error 祖宗之法就是这么写的
				lib.card.list = lib.guozhanPile_yingbian.slice(0);
				delete lib.translate.shuiyanqijunx_info_guozhan;
				// @ts-expect-error 祖宗之法就是这么写的
				const pack = lib.yingbian_guozhan;
				for (const i in pack) {
					// @ts-expect-error 祖宗之法就是这么写的
					lib.characterPack.mode_guozhan[i] = pack[i];
					game.registerGuozhanCharacter(i, pack[i]);
				}
				break;
			}
			case "normal":
				// @ts-expect-error 祖宗之法就是这么写的
				lib.card.list = lib.guozhanPile.slice(0);
				break;
		}

		if (_status.mode != "free") {
			applyEquipmentSettings();
			// @ts-expect-error 祖宗之法就是这么写的
			game.fixedPile = true;
		} else {
			delete lib.translate.shuiyanqijunx_info_guozhan;
		}

		game.prepareArena(undefined, isHanjinDeck(mode));
		// game.delay();
		game.showChangeLog();

		if (_status.brawl && _status.brawl.submode) {
			_status.mode = _status.brawl.submode;
		}
		if (get.config("separatism")) {
			// @ts-expect-error 祖宗之法就是这么写的
			_status.separatism = true;
		}

		for (let i = 0; i < game.players.length; ++i) {
			game.players[i].node.name.hide();
			game.players[i].node.name2.hide();
			game.players[i].getId();
		}

		if (!await prepareGuozhanPool(game.players.length)) return;
		if (isHanjinDeck(_status.mode)) ui.create.cardsAsync();

		if (_status.brawl && _status.brawl.chooseCharacterBefore) {
			await _status.brawl.chooseCharacterBefore();
		}

		// @ts-expect-error 祖宗之法就是这么写的
		await game.chooseCharacter();
	}

	// 后面暂时不加注释了，等重构吧
	if (ui.coin) {
		_status.coinCoeff = get.coinCoeff([game.me.name1, game.me.name2]);
	}

	let playerFirst;
	// @ts-expect-error 祖宗之法就是这么写的
	if (_status.cheat_seat) {
		// @ts-expect-error 祖宗之法就是这么写的
		let seat = _status.cheat_seat.link;
		if (seat == 0) {
			playerFirst = game.me;
		} else {
			playerFirst = game.players[game.players.length - seat];
		}
		if (!playerFirst) {
			playerFirst = game.me;
		}
		// @ts-expect-error 祖宗之法就是这么写的
		delete _status.cheat_seat;
	} else {
		playerFirst = game.players[Math.floor(Math.random() * game.players.length)];
	}

	broadcastAll(() => game.preloadGuozhanAudio());
	await event.trigger("gameStart");

	await game.gameDraw(playerFirst);
	broadcastAll(player => {
		for (let i = 0; i < game.players.length; ++i) {
			var seatNum = get.distance(player, game.players[i], "absolute");
			game.players[i].name = `unknown${seatNum}`;
			game.players[i].node.name_seat = ui.create.div(".name.name_seat", get.seatTranslation(seatNum), game.players[i]);
			// if(game.players[i]==game.me){
			// 	lib.translate[game.players[i].name]+='（你）';
			// }
		}
	}, playerFirst);

	const players = get.players(lib.sort.position);
	const info = [];
	for (let i = 0; i < players.length; ++i) {
		info.push({
			name: game.players[i].name,
			translate: lib.translate[game.players[i].name],
			name1: players[i].name1,
			name2: players[i].name2,
			nickname: players[i].node.nameol.innerHTML,
		});
	}

	// @ts-expect-error 祖宗之法就是这么写的
	_status.videoInited = true;
	game.addVideo("init", null, info);

	if (_status.mode == "mingjiang") {
		// @ts-expect-error 祖宗之法就是这么写的
		game.showIdentity(true);
	} else {
		for (let i = 0; i < game.players.length; ++i) {
			game.players[i].ai.shown = 0;
		}
	}
	if (_status.connectMode && lib.configOL.change_card) {
		game.replaceHandcards(game.players.slice(0));
	}

	await game.phaseLoop(playerFirst);
};

async function prepareGuozhanPool(count) {
	delete _status.guozhanPoolSettings;
	delete _status.guozhanActiveFactions;
	delete _status.guozhanBannedFactions;
	delete _status.guozhanYexinjiaPool;
	_status.guozhanPoolSettings = get.guozhanPoolSettings();
	const names = get.guozhanPrepareChoicePool(get.guozhanEnabledCharacters());
	const factions = guozhanFactions.filter(group => get.guozhanActiveFactions().includes(group)
		&& names.some(name => guozhanCharacterFactions(lib.character[name]).includes(group)));
	let active = factions;
	const chosen = _status.connectMode ? [] : lib.config.continue_name || [];
	const canDeal = (groups, pool = names, seats = count) => get.guozhanReservePairs(pool, seats, groups).length === seats;
	const canReuse = groups => chosen.length === 2 && chosen.every(name => names.includes(name) && guozhanCharacterFactions(lib.character[name])
		.some(group => !guozhanFactions.includes(group) || groups.includes(group)))
		&& canDeal(groups, names.filter(name => !chosen.includes(name)), count - 1);

	if (factions.length > 4) {
		const candidates = [];
		for (let mask = 0; mask < 1 << factions.length; mask++) {
			const groups = factions.filter((_, index) => mask & (1 << index));
			if (groups.length === 4 && canDeal(groups)) candidates.push(groups);
		}
		active = candidates.filter(canReuse).randomGet() || candidates.randomGet();
	}
	if (!active || !canDeal(active)) {
		const message = "当前将池不足以为每位玩家分配两名可搭配的武将，请开启更多势力或扩展，或减少游戏人数。";
		game.broadcastAll(message => {
			ui.create.dialog(message);
			if (!game.online || game.onlinezhu) ui.create.system("返回设置", () => game.restartOnlineRoom(), true);
		}, message);
		return false;
	}

	const banned = factions.filter(group => !active.includes(group));
	const changes = {};
	for (const [name, info] of Object.entries(lib.character)) {
		if (!info.doubleGroup?.length) continue;
		const groups = info.doubleGroup.filter(group => !guozhanFactions.includes(group) || active.includes(group));
		if (!groups.length || groups.length === info.doubleGroup.length) continue;
		// 仅调整本局默认势力。保留武将牌上的完整势力，选将时再取交集。
		if (!groups.includes(info.group)) changes[name] = { group: groups[0] };
	}
	const round = { active, banned, changes, wild: get.guozhanYexinjiaPool() };
	if (isHanjinDeck(_status.mode)) {
		lib.card.list = buildGuozhanHanjinDeck(_status.mode, active, get.guozhanPoolSettings().wild === true, get.guozhanPoolSettings());
		startKnowledge(lib.card.list);
	}
	if (_status.connectMode) lib.configOL.guozhanRound = round;
	game.broadcastAll(applyGuozhanRound, round);

	if (chosen.length && (!canReuse(active) || !get.guozhanCanChoosePair(...chosen))) game.saveConfig("continue_name");
	if (banned.length) {
		const label = `本局随机禁用势力：${banned.map(group => get.translation(group)).join("、")}`;
		game.log(label);
		const id = lib.status.videoId++;
		game.broadcastAll((label, id) => {
			ui.create.dialog(label, "forcebutton").videoId = id;
		}, label, id);
		await game.delay(2);
		game.broadcastAll("closeDialog", id);
	}
	return true;
}

function applyGuozhanRound({ active, banned, changes, wild }) {
	_status.guozhanActiveFactions = active;
	_status.guozhanBannedFactions = banned;
	_status.guozhanYexinjiaPool = wild;
	for (const [name, change] of Object.entries(changes)) {
		if (lib.character[name]) lib.character[name] = new lib.element.Character({ ...lib.character[name], ...change });
	}
}

export const startBefore = () => {
	installHanjinAdaptation();
	game.videoContent.gzGeneralSwap = replayGeneralSwap;
	const playback = localStorage.getItem(lib.configprefix + "playback");

	// @ts-expect-error 祖宗之法就是这么写的
	for (let character in lib.characterPack.mode_guozhan) {
		if (!get.config("onlyguozhan") && !playback) {
			if (lib.character[character.slice(3)] && (!get.config("guozhanSkin") || !lib.characterPack.mode_guozhan[character].hasSkinInGuozhan)) {
				lib.character[character.slice(3)].isUnseen = true;
			}
		}
		// @ts-expect-error 祖宗之法就是这么写的
		game.registerGuozhanCharacter(character, lib.characterPack.mode_guozhan[character]);
	}
	const shenInGuozhan = _status.connectMode ? lib.configOL.shenInGuozhan : get.config("shenInGuozhan");
	for (const character in lib.character) {
		if (shenInGuozhan && lib.selectGroup.includes(lib.character[character].group)) {
			continue;
		}
		if (lib.character[character].groupInGuozhan) {
			lib.character[character].group = lib.character[character].groupInGuozhan;
		}
	}
};

export const onreinit = () => {
	// @ts-expect-error 祖宗之法就是这么写的
	const pack = lib.characterPack.mode_guozhan;

	for (const character in pack) {
		game.registerGuozhanCharacter(character, pack[character]);
	}

	const shenInGuozhan = _status.connectMode ? lib.configOL.shenInGuozhan : get.config("shenInGuozhan");
	for (const character in lib.character) {
		if (shenInGuozhan && lib.selectGroup.includes(lib.character[character].group)) {
			continue;
		}
		if (lib.character[character].groupInGuozhan) {
			lib.character[character].group = lib.character[character].groupInGuozhan;
		}
	}
	if (lib.configOL.guozhanRound) applyGuozhanRound(lib.configOL.guozhanRound);
};

function applyEquipmentSettings() {
	if (get.guozhanPoolSettings().jilinqianyi !== true) {
		lib.card.list = lib.card.list.filter(card => card[2] !== "jilinqianyi");
	}
	startKnowledge(lib.card.list);
}
