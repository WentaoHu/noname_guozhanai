import { menux, menuxpages, setUpdateActive, createConfig, clickToggle, updateActive } from "../index.js";
import "../../../../../noname.js";
import { renderGuozhanMuseum } from "../../../../../mode/guozhan/src/museum.js";
import { hanjinLordEquipment } from "../../../../../mode/guozhan/src/info/hanjinPile.js";
import { readGuozhanPoolSettings, guozhanPoolConfigKey, guozhanPackEnabled, rosterFactions, guozhanFactionEnabled, rosterExpansionSwitches, guozhanPackMembership, guozhanCommandersEnabled, guozhanRosterCharacterVisible, rosterFactionOrder, guozhanCharacterEnabled, guozhanCategoryPacks, guozhanCategories } from "../../../../../mode/guozhan/src/pool.js";
import { _status } from "../../../../status/index.js";
import { lib } from "../../../../library/index.js";
import { game } from "../../../../game/index.js";
import { get } from "../../../../get/index.js";
import { ui } from "../../../index.js";
const characterPackMenu = function(connectMenu, settingsMenu = void 0) {
  const cacheMenux = menux;
  const cacheMenuxpages = menuxpages;
  var start = settingsMenu?.page ?? cacheMenuxpages.shift();
  var rightPane = start.lastChild;
  var clickMode = function() {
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
    refreshActive(this);
    if (this.link) {
      rightPane.appendChild(this.link);
    } else {
      this._initLink();
      rightPane.appendChild(this.link);
    }
    rightPane.scrollTop = 0;
  };
  function refreshActive(node) {
    if (!node) {
      node = start.firstChild.querySelector(".active");
      if (!node) {
        return;
      }
    }
    if (!node.link) {
      node._initLink();
    }
    const draft = settingsMenu && {
      pool: settingsMenu.get("guozhanPool") ?? {},
      banned: settingsMenu.get("banned"),
      deck: settingsMenu.get("guozhan_mode"),
      characterPacks: settingsMenu.get("characterPack")
    };
    for (const item of node.link.querySelectorAll(".character, .guozhan-pool-toggle")) {
      item.updateBanned?.(draft);
    }
  }
  if (!settingsMenu) setUpdateActive(refreshActive);
  var usesConnectPackConfig = function(mode) {
    return connectMenu || mode === "mode_guozhan" && (_status.connectMode || lib.config.mode === "connect");
  };
  var updateNodes = function() {
    for (var i2 = 0; i2 < start.firstChild.childNodes.length; i2++) {
      var node = start.firstChild.childNodes[i2];
      if (node.mode) {
        if (node.mode.startsWith("mode_")) {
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
  var togglePack = function(bool) {
    var name = this._link.config._name;
    if (name.startsWith("mode_extension")) {
      const extName = name.slice(15);
      if (!game.hasExtension(extName) || !game.hasExtensionLoaded(extName)) {
        return false;
      }
      game.saveExtensionConfig(extName, "characters_enable", bool);
    } else {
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
  var loadConnectModeCharacterPacks = function() {
    if (!connectMenu && lib.config.mode != "connect") {
      return;
    }
    Object.keys(lib.mode).forEach((mode) => {
      if (!lib.mode[mode].connect || !lib.config.all.mode.includes(mode) || lib.characterPack["mode_" + mode]) {
        return;
      }
      game.loadModeAsync(mode, (modeConfig) => {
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
  var getBannedConfigName = function(packMode) {
    if (connectMenu) {
      var activeMode = cacheMenux.pages[0].firstChild.querySelector(".active");
      if (activeMode && activeMode.mode) {
        return "connect_" + activeMode.mode + "_banned";
      }
    } else if (packMode === "mode_guozhan" && usesConnectPackConfig(packMode)) {
      return "connect_guozhan_banned";
    } else if (!_status.connectMode) {
      return get.mode() + "_banned";
    }
  };
  function guozhanDeckMode(mode) {
    const config = lib.config.mode_config.guozhan;
    return usesConnectPackConfig(mode) ? config?.connect_guozhan_mode : config?.guozhan_mode;
  }
  function addPoolToggle(page, mode, name, readValue, writeValue, path) {
    if (settingsMenu) {
      if (settingsMenu.supports(path)) page.appendChild(settingsMenu.control({ name }, path));
      return;
    }
    const online = usesConnectPackConfig(mode);
    const read = () => readGuozhanPoolSettings(online);
    const toggle = createConfig({
      name,
      init: readValue(read()),
      onclick(enabled) {
        const settings = { ...read() };
        writeValue(settings, enabled);
        game.saveConfig(guozhanPoolConfigKey(online), settings);
        refreshActive();
      }
    }, page);
    toggle.classList.add("guozhan-pool-toggle");
    toggle.tabIndex = 0;
    toggle.setAttribute("role", "switch");
    toggle.updateBanned = () => {
      const enabled = readValue(read());
      toggle.classList.toggle("on", enabled);
      toggle.setAttribute("aria-checked", String(enabled));
    };
    toggle.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        clickToggle.call(toggle);
      }
    });
    toggle.updateBanned();
  }
  function addExpansionToggle(page, mode, name, pack) {
    addPoolToggle(
      page,
      mode,
      name,
      (settings) => guozhanPackEnabled(settings, pack),
      (settings, enabled) => {
        settings.packs = { ...settings.packs, [pack]: enabled };
      },
      "guozhanPool.packs." + pack
    );
  }
  function renderPoolSettings(page, mode) {
    const title = (text) => ui.create.div(".guozhan-section-title", text, page);
    ui.create.div(".guozhan-pool-note", "开关在下一局生效。启用超过四个势力时，每局随机保留四个。", page);
    title("按势力");
    for (const faction of rosterFactions) {
      addPoolToggle(
        page,
        mode,
        get.translation(faction),
        (settings) => guozhanFactionEnabled(settings, faction, guozhanDeckMode(mode)),
        (settings, enabled) => {
          settings.factions = { ...settings.factions, [faction]: enabled };
        },
        "guozhanPool.factions." + faction
      );
    }
    addPoolToggle(page, mode, "野心家", (settings) => settings.wild === true, (settings, enabled) => {
      settings.wild = enabled;
    }, "guozhanPool.wild");
    addPoolToggle(page, mode, "君主", (settings) => settings.jun === true, (settings, enabled) => {
      settings.jun = enabled;
    }, "guozhanPool.jun");
    addPoolToggle(page, mode, "戢鳞潜翼", (settings) => settings.jilinqianyi === true, (settings, enabled) => {
      settings.jilinqianyi = enabled;
    }, "guozhanPool.jilinqianyi");
    title("按扩展");
    for (const [label, pack] of rosterExpansionSwitches) {
      addExpansionToggle(page, mode, label, pack);
    }
    if (settingsMenu?.supports("characterPack")) {
      title("通用武将包");
      for (const pack of settingsMenu.catalogs.characterPack) {
        const name = lib.translate[pack + "_character_config"] || get.translation(pack);
        page.appendChild(settingsMenu.control({ name }, "characterPack", pack));
      }
    }
    if (settingsMenu?.supports("guozhanPool.hanjinAdaptation")) {
      title("汉晋牌堆");
      page.appendChild(settingsMenu.control({ name: "启用应变" }, "guozhanPool.hanjinAdaptation"));
      for (const [id, { label }] of Object.entries(hanjinLordEquipment)) {
        const path = "guozhanPool.hanjinLordDisabled." + id;
        if (settingsMenu.supports(path)) page.appendChild(settingsMenu.control({ name: "禁用" + label }, path));
      }
    }
  }
  var createModeConfig = function(mode, position, position2, category) {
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
      node.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          clickMode.call(node);
        }
      });
    }
    node._initLink = function() {
      node.link = page;
      page.node = node;
      if (category?.settings) {
        page.classList.add("menu-buttons", "leftbutton");
        renderPoolSettings(page, mode);
        return;
      }
      if (category?.museum) {
        page.classList.add("menu-buttons", "guozhan-museum");
        renderGuozhanMuseum(page, _info, guozhanPackMembership(lib.characterSort[mode]), (key) => get.translation(key), lib.skill);
        return;
      }
      if (category?.followers) {
        page.classList.add("menu-buttons", "leftbutton");
        addPoolToggle(page, mode, "启用统领", guozhanCommandersEnabled, (settings, enabled) => {
          settings.commanders = enabled;
        }, "guozhanPool.commanders");
        ui.create.div(".guozhan-pool-note", "开关在下一局生效。关闭后，统领不能升级士兵或让同势力角色印牌。", page);
        const ids = Object.keys(_info).filter((id) => id.startsWith("gz_shibing_") && guozhanRosterCharacterVisible(_info[id], id));
        ids.sort((a, b) => rosterFactionOrder(_info[a]) - rosterFactionOrder(_info[b]));
        const grid = ui.create.div(".guozhan-card-grid", page);
        for (const button of ui.create.buttons(ids, "character", grid)) {
          button.classList.add("noclick");
          button.listen(() => ui.click.charactercard(button.link, button, "guozhan"));
          button.updateBanned = (draft) => {
            const settings = draft ? draft.pool : readGuozhanPoolSettings(usesConnectPackConfig(mode));
            button.classList.toggle("banned", !guozhanCommandersEnabled(settings));
          };
        }
        return;
      }
      var list = [];
      for (var i2 in _info) {
        const characterInfo = _info[i2];
        if (characterInfo.isUnseen || category && (i2.startsWith("gz_shibing") || !guozhanRosterCharacterVisible(characterInfo, i2))) {
          continue;
        }
        if (connectMenu && lib.connectBanned.includes(i2)) {
          continue;
        }
        list.push(i2);
      }
      if (category) list.sort((a, b) => rosterFactionOrder(_info[a]) - rosterFactionOrder(_info[b]));
      else list.sort(lib.sort.character);
      var list2 = list.slice(0);
      const createPackToggle = () => createConfig({
        name: "开启",
        _name: mode,
        init: (() => {
          if (mode.startsWith("mode_extension")) {
            const extName = mode.slice(15);
            if (!game.hasExtension(extName) || !game.hasExtensionLoaded(extName)) {
              return false;
            }
            if (lib.config[`extension_${extName}_characters_enable`] === void 0) {
              game.saveExtensionConfig(extName, "characters_enable", true);
            }
            return lib.config[`extension_${extName}_characters_enable`] === true;
          } else {
            if (mode == "mode_guozhan") {
              return usesConnectPackConfig(mode) ? !lib.config.connect_characters.includes(mode) : true;
            }
            return usesConnectPackConfig(mode) ? !lib.config.connect_characters.includes(mode) : lib.config.characters.includes(mode);
          }
        })(),
        onclick: togglePack
      });
      var cfgnodeAI = !settingsMenu && createConfig({
        name: "仅点将可用",
        _name: mode,
        init: lib.config[`forbidai_user_${mode}`],
        intro: "将该武将包内的武将全部设置为仅点将可用",
        onclick(bool) {
          game.saveConfig(`forbidai_user_${mode}`, bool);
        }
      });
      if (settingsMenu) {
        page.style.paddingTop = "8px";
      } else if (category?.standard || !category && !mode.startsWith("mode_")) {
        cfgnodeAI.style.marginTop = "0px";
        if (!category) page.appendChild(createPackToggle());
        page.appendChild(cfgnodeAI);
      } else if (mode.startsWith("mode_extension")) {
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
      var banCharacter = function(e) {
        if (settingsMenu) {
          settingsMenu.showCardOptions(get.translation(this.link), [["禁用武将", "banned", this.link]]);
          return;
        }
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
      var updateBanned = function(draft) {
        var _list = draft ? draft.banned : lib.config[getBannedConfigName(mode)];
        const settings = category && (draft ? draft.pool : readGuozhanPoolSettings(usesConnectPackConfig(mode)));
        const info = this.guozhanExtension ? lib.characterPack[this.guozhanExtension]?.[this.link] : _info[this.link];
        const pack = this.guozhanExtension || membership[this.link] || "guozhan_other";
        if (settings && info) this.classList.toggle("forcehide", !guozhanRosterCharacterVisible(info, this.link));
        const disabledByPool = settings && info && !guozhanCharacterEnabled(settings, this.link, info, pack, draft ? draft.deck : guozhanDeckMode(mode));
        const disabledPack = draft?.characterPacks && !draft.characterPacks.includes(mode);
        if (disabledByPool || disabledPack || _list?.includes(this.link)) {
          this.classList.add("banned");
        } else {
          this.classList.remove("banned");
        }
      };
      function renderCharacters(ids, extension) {
        const grid = category ? ui.create.div(".guozhan-card-grid", page) : page;
        for (const button of ui.create.buttons(ids, "character", grid)) {
          button.classList.add("noclick");
          if (extension) button.guozhanExtension = extension;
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
      const membership = guozhanPackMembership(sortedPacks);
      const heading = (label) => ui.create.div(".guozhan-section-title", label, page);
      if (category) {
        if (category.standard || category.byFaction) {
          const factions = rosterFactions;
          for (const group of factions) {
            const ids = list2.filter((id) => category.packs.includes(membership[id]) && _info[id].group === group);
            if (!ids.length) continue;
            heading(get.translation(group));
            renderCharacters(ids);
          }
        } else {
          if (category.label === "晋国") heading("晋国武将重做预留");
          const packs = guozhanCategoryPacks(category, membership, list2);
          for (const pack of packs) {
            const ids = list2.filter((id) => (membership[id] || "guozhan_other") === pack);
            if (!ids.length) continue;
            const label = pack === "guozhan_other" ? "其他" : get.translation(pack);
            if (category.localSwitch) addExpansionToggle(page, mode, label, pack);
            else if (packs.length > 1 || category.label === "纵横") heading(label);
            renderCharacters(ids);
          }
        }
      } else if (sortedPacks) {
        const remaining = new Set(list2);
        for (const [pack, members] of Object.entries(sortedPacks || {})) {
          const ids = list2.filter((id) => members.includes(id) && remaining.delete(id));
          if (!ids.length) {
            continue;
          }
          const readBans = () => lib.config[getBannedConfigName(mode)] || [];
          const canToggle = !mode.startsWith("mode_") || mode.startsWith("mode_extension_") || mode === "mode_guozhan";
          const section = createConfig({
            name: lib.translate[pack] || lib.translate[pack + "_character_config"] || pack,
            intro: lib.translate[pack + "_info"] || false,
            _name: pack,
            init: ids.some((id) => !readBans().includes(id)),
            ...canToggle ? {
              onclick(enabled) {
                const configName = getBannedConfigName(mode);
                if (!configName) return;
                const banned2 = lib.config[configName] || [];
                for (const id of members) {
                  if (enabled) banned2.remove(id);
                  else banned2.add(id);
                }
                game.saveConfig(configName, banned2);
                updateActive();
              }
            } : { clear: true }
          });
          page.appendChild(section);
          renderCharacters(ids);
        }
        if (remaining.size) {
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
          ui.create.div(".config.pointerspan", "<span>隐藏武将包</span>", page, function() {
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
    if (!settingsMenu && !get.config("menu_loadondemand")) {
      node._initLink();
    }
    return node;
  };
  if (settingsMenu) {
    addCharacterPack("mode_guozhan");
    return refreshActive;
  }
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
    const node = Array.from(start.firstChild.children).find((node2) => node2.mode && node2.style.display != "none" && !node2.classList.contains("forcehide"));
    if (node) {
      clickMode.call(node);
    }
  }
  function addCharacterPack(packName) {
    if (packName.startsWith("mode_extension_") && connectMenu) lib.connectCharacterPack.add(packName);
    if (packName !== "mode_guozhan" || !lib.characterPack[packName] || Array.from(start.firstChild.children).some((node) => node.mode === packName)) return;
    const position = start.firstChild;
    start.classList.add("guozhan-character-page");
    const first = position.firstChild;
    for (const category of [{ label: "将池开关", settings: true }, ...guozhanCategories]) {
      createModeConfig(packName, position, first, category);
    }
    if (connectMenu && !settingsMenu) lib.connectCharacterPack.add(packName);
    activateFirstPack();
    if (!settingsMenu) updateNodes();
  }
  return addCharacterPack;
};
export {
  characterPackMenu
};
