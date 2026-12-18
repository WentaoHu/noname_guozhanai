import { menuContainer, popupContainer, updateActive, setUpdateActive, updateActiveCard, setUpdateActiveCard, menux, menuxpages, menuUpdates, openMenu, clickToggle, clickSwitcher, clickContainer, clickMenuItem, createMenu, createConfig } from "../index.js";
import { ui, game, get, ai, lib, _status } from "noname";

const guozhanCategories = [
	{ label: "国战标准包", packs: ["guozhan_default"] },
	{ label: "阵势变权", packs: ["guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan"] },
	{ label: "不臣篇单势力", packs: ["guozhan_single"] },
	{ label: "不臣篇双势力", packs: ["guozhan_double"] },
	{ label: "野心家", packs: ["guozhan_yexinjia"] },
	{ label: "晋国", packs: ["guozhan_jin", "guozhan_jinEX1"] },
	{ label: "EX", packs: null },
];
const mainGuozhanPacks = new Set(guozhanCategories.flatMap(category => category.packs || []));

export const characterPackMenu = function (connectMenu) {
	/**
	 * 由于联机模式会创建第二个菜单，所以需要缓存一下可变的变量
	 */
	// const cacheMenuContainer = menuContainer;
	// const cachePopupContainer = popupContainer;
	const cacheMenux = menux;
	const cacheMenuxpages = menuxpages;
	/** @type { HTMLDivElement } */
	// @ts-expect-error ignore
	var start = cacheMenuxpages.shift();
	// 用于切换显示对应武将包所有武将的界面
	var rightPane = start.lastChild;

	var clickMode = function () {
		var active = this.parentNode.querySelector(".active");
		if (active) {
			if (active === this) {
				return;
			}
			active.classList.remove("active");
			if (active.hasAttribute("aria-pressed")) active.setAttribute("aria-pressed", "false");
			active.link.remove();
		}
		this.classList.add("active");
		if (this.hasAttribute("aria-pressed")) this.setAttribute("aria-pressed", "true");
		updateActive(this);
		if (this.link) {
			rightPane.appendChild(this.link);
		} else {
			this._initLink();
			rightPane.appendChild(this.link);
		}
		rightPane.scrollTop = 0;
	};
	setUpdateActive(function (node) {
		if (!node) {
			node = start.firstChild.querySelector(".active");
			if (!node) {
				return;
			}
		}
		if (!node.link) {
			node._initLink();
		}
		for (const item of node.link.querySelectorAll(".character, .guozhan-pack-toggle")) {
			item.updateBanned?.();
		}
	});
	var usesConnectPackConfig = function (mode) {
		return connectMenu || (mode == "mode_guozhan" && lib.config.mode == "connect");
	};
	var updateNodes = function () {
		for (var i = 0; i < start.firstChild.childNodes.length; i++) {
			var node = start.firstChild.childNodes[i];
			if (node.mode) {
				if (node.mode.startsWith("mode_")) {
					// 扩展武将包开启逻辑
					if (node.mode.startsWith("mode_extension")) {
						const extName = node.mode.slice(15);
						if (!game.hasExtension(extName) || !game.hasExtensionLoaded(extName)) {
							continue;
						}
						if (lib.config[`extension_${extName}_characters_enable`] == true) {
							node.classList.remove("off");
							if (node.link) {
								node.link.firstChild.classList.add("on");
							}
						} else {
							node.classList.add("off");
							if (node.link) {
								node.link.firstChild.classList.remove("on");
							}
						}
					}
					continue;
				}
				if (node.mode == "custom") {
					continue;
				}
				if (usesConnectPackConfig(node.mode)) {
					if (!lib.config.connect_characters.includes(node.mode)) {
						node.classList.remove("off");
						if (node.link) {
							node.link.firstChild.classList.add("on");
						}
					} else {
						node.classList.add("off");
						if (node.link) {
							node.link.firstChild.classList.remove("on");
						}
					}
				} else {
					if (lib.config.characters.includes(node.mode)) {
						node.classList.remove("off");
						if (node.link) {
							node.link.firstChild.classList.add("on");
						}
					} else {
						node.classList.add("off");
						if (node.link) {
							node.link.firstChild.classList.remove("on");
						}
					}
				}
			}
		}
	};
	var togglePack = function (bool) {
		var name = this._link.config._name;
		// 扩展武将包开启逻辑
		if (name.startsWith("mode_extension")) {
			const extName = name.slice(15);
			if (!game.hasExtension(extName) || !game.hasExtensionLoaded(extName)) {
				return false;
			}
			game.saveExtensionConfig(extName, "characters_enable", bool);
		}
		// 原逻辑
		else {
			if (name == "mode_guozhan" && !usesConnectPackConfig(name)) {
				return false;
			}
			if (usesConnectPackConfig(name)) {
				if (!bool) {
					lib.config.connect_characters.add(name);
				} else {
					lib.config.connect_characters.remove(name);
				}
				game.saveConfig("connect_characters", lib.config.connect_characters);
			} else {
				if (bool) {
					lib.config.characters.add(name);
				} else {
					lib.config.characters.remove(name);
				}
				game.saveConfig("characters", lib.config.characters);
			}
		}
		updateNodes();
	};

	const isVisiblePack = name => name == "mode_guozhan" || name.startsWith("mode_extension_");
	var loadConnectModeCharacterPacks = function () {
		if (!connectMenu && lib.config.mode != "connect") {
			return;
		}
		Object.keys(lib.mode).forEach(mode => {
			if (!lib.mode[mode].connect || !lib.config.all.mode.includes(mode) || lib.characterPack["mode_" + mode]) {
				return;
			}
			game.loadModeAsync(mode, modeConfig => {
				if (modeConfig.translate) {
					Object.assign(lib.translate, modeConfig.translate);
				}
				if (modeConfig.characterSort) {
					Object.assign(lib.characterSort, modeConfig.characterSort);
				}
				if (modeConfig.characterPack) {
					for (var packName in modeConfig.characterPack) {
						lib.connectCharacterPack.remove(packName);
						lib.connectCharacterPack.unshift(packName);
						lib.characterPack[packName] = modeConfig.characterPack[packName];
						for (var characterName in modeConfig.characterPack[packName]) {
							lib.character[characterName] ||= modeConfig.characterPack[packName][characterName];
							if (characterName.startsWith("gz_")) {
								lib.translate[characterName] ||= lib.translate[characterName.slice(3)];
							}
						}
						addCharacterPack(packName);
					}
				}
			});
		});
	};
	var getBannedConfigName = function (packMode) {
		if (connectMenu) {
			var activeMode = cacheMenux.pages[0].firstChild.querySelector(".active");
			if (activeMode && activeMode.mode) {
				return "connect_" + activeMode.mode + "_banned";
			}
		} else if (packMode == "mode_guozhan" && lib.config.mode == "connect") {
			return "connect_guozhan_banned";
		} else if (!_status.connectMode) {
			return get.mode() + "_banned";
		}
	};

	var createModeConfig = function (mode, position, position2, category) {
		var _info = lib.characterPack[mode];
		var page = ui.create.div("");
		var node = ui.create.div(".menubutton.large", category?.label ?? lib.translate[mode + "_character_config"], position, clickMode);
		if (node.innerHTML.length >= 5) {
			node.classList.add("smallfont");
		}
		if (position2) {
			position.insertBefore(node, position2);
		}
		node.mode = mode;
		if (category) {
			node.classList.add("guozhan-category");
			node.tabIndex = 0;
			node.setAttribute("role", "button");
			node.setAttribute("aria-pressed", "false");
			node.addEventListener("keydown", event => {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					clickMode.call(node);
				}
			});
		}
		node._initLink = function () {
			node.link = page;
			page.node = node;
			var list = [];
			var boolAI = lib.config[`forbidai_user_${mode}`];
			for (var i in _info) {
				const characterInfo = _info[i];
				if (characterInfo.isUnseen) {
					continue;
				}
				if (connectMenu && lib.connectBanned.includes(i)) {
					continue;
				}
				list.push(i);
				// if (Boolean(boolAI) !== lib.config.forbidai_user.includes(i)) {
				//	lib.config.forbidai_user[boolAI ? "add" : "remove"](i);
				//	game.saveConfig("forbidai_user", lib.config.forbidai_user);
				// }
			}
			list.sort(lib.sort.character);
			var list2 = list.slice(0);
			const createPackToggle = () => createConfig({
				name: "开启",
				_name: mode,
				init: (() => {
					// 扩展武将包开启逻辑
					if (mode.startsWith("mode_extension")) {
						const extName = mode.slice(15);
						if (!game.hasExtension(extName) || !game.hasExtensionLoaded(extName)) {
							return false;
						}
						// 这块或许应该在加载扩展时候写
						if (lib.config[`extension_${extName}_characters_enable`] === undefined) {
							game.saveExtensionConfig(extName, "characters_enable", true);
						}
						return lib.config[`extension_${extName}_characters_enable`] === true;
					}
					// 原逻辑
					else {
						if (mode == "mode_guozhan") {
							return usesConnectPackConfig(mode) ? !lib.config.connect_characters.includes(mode) : true;
						}
						return usesConnectPackConfig(mode) ? !lib.config.connect_characters.includes(mode) : lib.config.characters.includes(mode);
					}
				})(),
				onclick: togglePack,
			});
			var cfgnodeAI = createConfig({
				name: "仅点将可用",
				_name: mode,
				init: boolAI,
				intro: "将该武将包内的武将全部设置为仅点将可用",
				onclick(bool) {
					game.saveConfig(`forbidai_user_${mode}`, bool);
					// lib.config.forbidai_user[bool ? "addArray" : "removeArray"](list);
					// game.saveConfig("forbidai_user", lib.config.forbidai_user);
				},
			});
			if (category || !mode.startsWith("mode_")) {
				cfgnodeAI.style.marginTop = "0px";
				if (!category) page.appendChild(createPackToggle());
				page.appendChild(cfgnodeAI);
			} else if (mode.startsWith("mode_extension")) {
				// 排除4个基本扩展
				// 给扩展的武将包加一个开启关闭的功能
				if (!lib.config.all.stockextension.includes(mode.slice(15))) {
					page.appendChild(createPackToggle());
					cfgnodeAI.style.marginTop = "0px";
				}
				page.appendChild(cfgnodeAI);
			} else {
				page.style.paddingTop = "8px";
			}
			if (lib.translate[mode + "_charactersInfo"]) {
				var modeTranslation = '<p style="padding-left: 2em; margin-block: unset;">' + lib.translate[mode + "_charactersInfo"] + "</p>";
				page.insertAdjacentHTML("beforeend", modeTranslation);
			}
			var banCharacter = function (e) {
				if (_status.clicked) {
					_status.clicked = false;
					return;
				}
				if (mode.startsWith("mode_") && !mode.startsWith("mode_extension_") && mode != "mode_favourite" && mode != "mode_banned") {
					if (!connectMenu && lib.config.show_charactercard) {
						ui.click.charactercard(this.link, this, mode == "mode_guozhan" ? "guozhan" : true);
					}
					return;
				}
				ui.click.touchpop();
				this._banning = connectMenu ? "online" : "offline";
				if (!connectMenu && lib.config.show_charactercard) {
					ui.click.charactercard(this.link, this);
				} else {
					ui.click.intro.call(this, e);
				}
				_status.clicked = false;
				delete this._banning;
			};
			var updateBanned = function () {
				var bannedConfigName = getBannedConfigName(mode);
				var _list = bannedConfigName && lib.config[bannedConfigName];
				if (_list && _list.includes(this.link)) {
					this.classList.add("banned");
				} else {
					this.classList.remove("banned");
				}
			};
			function renderCharacters(ids) {
				const grid = category ? ui.create.div(".guozhan-card-grid", page) : page;
				for (const button of ui.create.buttons(ids, "character", grid)) {
					button.classList.add("noclick");
					button.listen(banCharacter);
					ui.create.rarity(button);
					button.node.hp.style.transition = "all 0s";
					button.node.hp._innerHTML = button.node.hp.innerHTML;
					if (mode !== "mode_banned") {
						button.updateBanned = updateBanned;
					}
				}
			}

			const sortedPacks = lib.characterSort[mode];
			if (sortedPacks || category) {
				const remaining = new Set(list2);
				for (const [pack, members] of Object.entries(sortedPacks || {})) {
					const ids = list2.filter(id => members.includes(id) && remaining.delete(id));
					const belongsInCategory = !category || (category.packs ? category.packs.includes(pack) : !mainGuozhanPacks.has(pack));
					if (!ids.length || !belongsInCategory) {
						continue;
					}
					const readBans = () => lib.config[getBannedConfigName(mode)] || [];
					const canToggle = !mode.startsWith("mode_") || mode.startsWith("mode_extension_") || mode === "mode_guozhan";
					const section = createConfig({
						name: lib.translate[pack] || lib.translate[pack + "_character_config"] || pack,
						intro: lib.translate[pack + "_info"] || false,
						_name: pack,
						init: ids.some(id => !readBans().includes(id)),
						...(canToggle ? {
							onclick(enabled) {
								const configName = getBannedConfigName(mode);
								if (!configName) return;
								const banned = lib.config[configName] || [];
								for (const id of members) {
									if (enabled) banned.remove(id);
									else banned.add(id);
								}
								game.saveConfig(configName, banned);
								updateActive();
							},
						} : { clear: true }),
					});
					if (category) {
						section.classList.add("guozhan-pack-toggle");
						section.updateBanned = () => section.classList.toggle("on", ids.some(id => !readBans().includes(id)));
					}
					page.appendChild(section);
					renderCharacters(ids);
				}
				if (remaining.size && (!category || !category.packs)) {
					page.appendChild(createConfig({ name: "其他", _name: "others", clear: true }));
					renderCharacters([...remaining]);
				}
			} else {
				renderCharacters(list);
			}
			page.classList.add("menu-buttons");
			page.classList.add("leftbutton");
			if (!connectMenu) {
				if (lib.config.all.sgscharacters.includes(mode)) {
					ui.create.div(".config.pointerspan", '<span style="opacity:0.5">该武将包不可被隐藏</span>', page);
				} else if (!mode.startsWith("mode_")) {
					ui.create.div(".config.pointerspan", "<span>隐藏武将包</span>", page, function () {
						if (this.firstChild.innerHTML == "隐藏武将包") {
							if (confirm("真的要隐藏“" + get.translation(mode + "_character_config") + "”武将包吗？\n建议使用“关闭”而不是“隐藏”功能，否则将会影响其他相关武将包的正常运行！")) {
								this.firstChild.innerHTML = "武将包将在重启后隐藏";
								lib.config.hiddenCharacterPack.add(mode);
								if (!lib.config.prompt_hidepack) {
									alert("隐藏的扩展包可通过选项-其它-重置隐藏内容恢复");
									game.saveConfig("prompt_hidepack", true);
								}
							}
						} else {
							this.firstChild.innerHTML = "隐藏武将包";
							lib.config.hiddenCharacterPack.remove(mode);
						}
						game.saveConfig("hiddenCharacterPack", lib.config.hiddenCharacterPack);
					});
				}
			}
		};
		if (!get.config("menu_loadondemand")) {
			node._initLink();
		}
		return node;
	};
	if (lib.config.show_favourite_menu && !connectMenu && Array.isArray(lib.config.favouriteCharacter)) {
		lib.characterPack.mode_favourite = {};
		for (var i = 0; i < lib.config.favouriteCharacter.length; i++) {
			var favname = lib.config.favouriteCharacter[i];
			if (lib.character[favname]) {
				lib.characterPack.mode_favourite[favname] = lib.character[favname];
			}
		}
		var favouriteCharacterNode = createModeConfig("mode_favourite", start.firstChild);
		if (!favouriteCharacterNode.link) {
			favouriteCharacterNode._initLink();
		}
		ui.favouriteCharacter = favouriteCharacterNode.link;
		if (get.is.empty(lib.characterPack.mode_favourite)) {
			ui.favouriteCharacter.node.style.display = "none";
		}
		delete lib.characterPack.mode_favourite;
	}
	if (!connectMenu && lib.config.show_ban_menu) {
		lib.characterPack.mode_banned = {};
		for (var i = 0; i < lib.config.all.mode.length; i++) {
			var banned = lib.config[lib.config.all.mode[i] + "_banned"];
			if (banned) {
				for (var j = 0; j < banned.length; j++) {
					if (lib.character[banned[j]]) {
						lib.characterPack.mode_banned[banned[j]] = lib.character[banned[j]];
					}
				}
			}
		}
		var bannednode = createModeConfig("mode_banned", start.firstChild);
		if (get.is.empty(lib.characterPack.mode_banned)) {
			bannednode.style.display = "none";
		}
		delete lib.characterPack.mode_banned;
	}
	for (const packName of Object.keys(lib.characterPack)) {
		addCharacterPack(packName);
	}
	activateFirstPack();
	loadConnectModeCharacterPacks();
	updateNodes();

	function activateFirstPack() {
		if (start.firstChild.querySelector(".active")) {
			return;
		}
		const node = Array.from(start.firstChild.children).find(node => node.style.display != "none");
		if (node) {
			clickMode.call(node);
		}
	}

	function addCharacterPack(packName) {
		if (!isVisiblePack(packName) || Array.from(start.firstChild.children).some(node => node.mode == packName)) {
			return;
		}
		const position = start.firstChild;
		if (packName === "mode_guozhan") {
			start.classList.add("guozhan-character-page");
			const first = position.firstChild;
			for (const category of guozhanCategories) {
				createModeConfig(packName, position, first, category);
			}
		} else {
			createModeConfig(packName, position);
		}
		if (connectMenu) {
			lib.connectCharacterPack.add(packName);
		}
		activateFirstPack();
		updateNodes();
	}

	return addCharacterPack;
};
