import "../../noname.js";
import { Click } from "./click/index.js";
import { Create } from "./create/index.js";
import { lib } from "../library/index.js";
import { game } from "../game/index.js";
import { _status } from "../status/index.js";
import { get } from "../get/index.js";
class UI {
  updates = [];
  thrown = [];
  touchlines = [];
  todiscard = {};
  /**
   * @type { HTMLStyleElement[] }
   */
  playerPositions = [];
  create = new Create();
  click = new Click();
  selected = {
    /**
     * @type { Button[] }
     */
    buttons: [],
    /**
     * @type { Card[] }
     */
    cards: [],
    /**
     * @type { Player[] }
     */
    targets: []
  };
  /**
   * @type { Dialog[] }
   */
  dialogs;
  /**
   * @type { Dialog }
   */
  dialog;
  /**
   * @type { HTMLDivElement }
   */
  system;
  /**
   * @type { HTMLDivElement }
   */
  arena;
  /**
   * @type { Control[] }
   */
  controls;
  /**
   * @type { Control }
   */
  control;
  /**
   * @type { Control | undefined }
   */
  confirm;
  /**
   * @type { Control | undefined }
   */
  skills;
  /**
   * @type { Control | undefined }
   */
  skills1;
  /**
   * @type { Control | undefined }
   */
  skills2;
  /**
   * @type { Control | undefined }
   */
  skills3;
  /**
   * @type { HTMLDivElement }
   */
  window;
  /**
   * @type { HTMLDivElement }
   */
  pause;
  /** @type {HTMLButtonElement | undefined} */
  roundpause;
  /**
   * @type { HTMLAudioElement }
   */
  backgroundMusic;
  /**
   * @type { HTMLDivElement }
   */
  special;
  /**
   * @type { HTMLDivElement }
   */
  fakeme;
  /**
   * @type { HTMLDivElement }
   */
  chess;
  /**
   * 手动在菜单栏中添加一个武将包的ui
   * @type { ((packName: string) => void)[] }
   */
  updateCharacterPackMenu = [];
  /**
   * 手动在菜单栏中添加一个卡牌包的ui
   * @type { ((packName: string) => void)[] }
   */
  updateCardPackMenu = [];
  /**
   * @type { HTMLDivElement } 挑战模式下正在操作的角色
   */
  mebg;
  /**
   * @type { Function | undefined }
   */
  updateUpdate;
  /**
   * @type {HTMLDivElement}
   */
  commandnode;
  /**
   * @type {() => void}
   */
  updateVideoMenu;
  /**
   * @type {HTMLDivElement}
   */
  menuContainer;
  /**
   * @type {HTMLDivElement}
   */
  auto;
  /**
   * @type {HTMLDivElement}
   */
  wuxie;
  /**
   * @type {HTMLDivElement}
   */
  tempnowuxie;
  /**
   * @type {HTMLDivElement[]}
   */
  toastQueue = [];
  /**
   * @type {HTMLDivElement}
   */
  cardPile;
  /**
   * @type {HTMLDivElement}
   */
  discardPile;
  /**
   * @type {HTMLDivElement}
   */
  ordering;
  /**
   * @type {HTMLDivElement}
   */
  coin;
  /**
   * @type {Record<string, HTMLLinkElement | HTMLStyleElement>}
   */
  css;
  /**
   * PC端悬浮的手牌
   * @type {HTMLElement | null}
   */
  _handcardHover = null;
  /**
   * @type {(HTMLDivElement & {
   * 	fillnode: HTMLDivElement;
   * 	popnode: HTMLDivElement;
   * 	position: number;
   * 	set(text: string | number, percentage: number): void;
   * }) | undefined}
   */
  timer;
  /**
   * 计算手牌展开偏移量
   * - 触屏设备：点击选中时展开
   * - PC端：仅鼠标悬浮时展开
   * @param {HTMLElement[]} cards - 手牌数组
   * @param {{cardWidth?: number, currentMargin?: number}} [options] - 配置选项
   * @returns {{spreadIndex: number, spreadLeft: number, spreadRight: number}}
   */
  getSpreadOffset(cards, options = {}) {
    const result = { spreadIndex: -1, spreadLeft: 0, spreadRight: 0 };
    if (!lib.config.spread_card) return result;
    const cardWidth = options.cardWidth || 112;
    const currentMargin = options.currentMargin || cardWidth;
    if (currentMargin >= cardWidth - 2) return result;
    const isTouchscreen = lib.config.touchscreen;
    for (let i = 0; i < cards.length; i++) {
      let shouldSpread = false;
      if (isTouchscreen) {
        shouldSpread = cards[i].classList?.contains("selected");
      } else {
        shouldSpread = cards[i] === ui._handcardHover;
      }
      if (shouldSpread) {
        if (result.spreadIndex !== -1) {
          result.spreadIndex = -1;
          break;
        }
        result.spreadIndex = i;
      }
    }
    if (result.spreadIndex !== -1) {
      const spreadOffset = Math.max(0, cardWidth - currentMargin);
      result.spreadLeft = Math.round(spreadOffset * 0.2);
      result.spreadRight = spreadOffset;
    }
    return result;
  }
  refresh(node) {
    void window.getComputedStyle(node, null).getPropertyValue("opacity");
  }
  clear() {
    game.addVideo("uiClear");
    var thrown = document.getElementsByClassName("thrown");
    var nodes = [];
    var i;
    for (i = 0; i < thrown.length; i++) {
      nodes.push(thrown[i]);
    }
    for (i = 0; i < nodes.length; i++) {
      if (!nodes[i].fixed) {
        nodes[i].delete();
      }
    }
  }
  updatec() {
    if (!ui.control || _status.noupdatec) {
      return;
    }
    var length = 0, minoffset = -Infinity;
    var controls = [];
    var widths = [];
    var leftwidths = [];
    var add = function(node, first) {
      var thiswidth = parseInt(node.style.width);
      if (thiswidth) {
        thiswidth += 8;
        length += thiswidth;
        if (first) {
          leftwidths.push(thiswidth);
        } else {
          widths.push(thiswidth);
        }
      } else {
        length += node.offsetWidth;
        if (first) {
          leftwidths.push(node.offsetWidth);
        } else {
          widths.push(node.offsetWidth);
        }
      }
      if (first) {
        controls.unshift(node);
      } else {
        controls.push(node);
      }
    };
    widths = leftwidths.concat(widths);
    var staylefts = [];
    for (var i = 0; i < ui.control.childNodes.length; i++) {
      if (ui.control.childNodes[i].classList.contains("removing")) {
        continue;
      }
      if (lib.config.wuxie_right && ui.control.childNodes[i].stayleft) {
        staylefts.push(ui.control.childNodes[i]);
      } else {
        add(ui.control.childNodes[i]);
      }
    }
    if (staylefts.length) {
      var fullwidth = 0;
      var fullright = game.layout == "long" || game.layout == "long2" || game.chess || game.layout != "nova" && parseInt(ui.arena.dataset.number) <= 5;
      for (var i = 0; i < widths.length; i++) {
        fullwidth += widths[i] + 6;
        if (get.is.phoneLayout()) {
          fullwidth += 6;
        }
      }
      fullwidth /= 2;
      var currentLeft = 0;
      for (var stayleft of staylefts) {
        stayleft.currentLeft = currentLeft;
        fullwidth += stayleft.offsetWidth;
        currentLeft += stayleft.offsetWidth;
        if (get.is.phoneLayout()) {
          fullwidth += 18;
          currentLeft += 18;
        } else {
          fullwidth += 12;
          currentLeft += 12;
        }
      }
      if (fullright) {
        fullwidth += 124;
        if ((game.layout == "long2" || game.layout == "nova") && ui.arena.dataset.number == "8" && get.mode() != "boss") {
          fullwidth += game.me.getLeft();
        }
      } else {
        fullwidth += 154;
      }
      for (var stayleft of staylefts) {
        if (game.layout != "default") {
          var current_offset = stayleft._offset;
          if (fullright) {
            stayleft._offset = Math.ceil(-ui.arena.offsetWidth / 2) + 135;
            if ((game.layout == "long2" || game.layout == "nova") && ui.arena.dataset.number == "8" && get.mode() != "boss") {
              stayleft._offset += game.me.getLeft();
            }
          } else {
            stayleft._offset = Math.ceil(-ui.arena.offsetWidth / 2) + 165;
          }
          stayleft._offset += stayleft.currentLeft;
          if (current_offset != stayleft._offset) {
            stayleft.addTempClass("controlpressdownx", 500);
            stayleft.style.transform = "translateX(" + stayleft._offset + "px)";
          }
        } else {
          add(stayleft, true);
        }
      }
      if (staylefts.length && controls.length) {
        var last = staylefts[staylefts.length - 1];
        minoffset = last._offset + last.offsetWidth + (get.is.phoneLayout() ? 18 : 12);
      }
    }
    if (!controls.length) {
      return;
    }
    var offset = -length / 2;
    if (minoffset > offset) {
      offset = minoffset;
    }
    var control = controls.shift();
    if (control._offset != offset) {
      control.addTempClass("controlpressdownx", 500);
      control.style.transform = "translateX(" + offset + "px)";
      control._offset = offset;
    }
    while (controls.length) {
      var control = controls.shift();
      var width = widths.shift();
      offset += width + 6;
      if (get.is.phoneLayout()) {
        offset += 6;
      }
      if (control._offset != offset) {
        control.addTempClass("controlpressdownx", 500);
        control.style.transform = "translateX(" + offset + "px)";
        control._offset = offset;
      }
    }
  }
  updatex() {
    ui.update.apply(this, arguments);
    const guozhan = get.mode() === "guozhan";
    if (!guozhan) ui.updatehl();
    for (var i = 0; i < lib.onresize.length; i++) {
      lib.onresize[i]();
    }
    var cfg = game.documentZoom / game.deviceZoom;
    ui.updated();
    game.documentZoom = cfg * game.deviceZoom;
    ui.updatez();
    if (guozhan) {
      ui.updatehl();
      ui.updatec();
    }
    delete ui._updatexr;
  }
  updatexr() {
    if (ui._updatexr) {
      clearTimeout(ui._updatexr);
    }
    if (ui.connectStartBar?.isConnected && ui.connectStartButton?.isConnected) {
      ui.updatex();
      return;
    }
    ui._updatexr = setTimeout(ui.updatex, 500);
  }
  updatejm(player, nodes, start, inv) {
    if (typeof start != "number") {
      start = 0;
    }
    var str;
    if (get.is.mobileMe(player) || game.layout == "default" || player.classList.contains("linked")) {
      str = "translateX(";
      if (inv) {
        str += "-";
      }
    } else {
      str = "translateY(";
    }
    var num = 0;
    for (var i = 0; i < nodes.childElementCount; i++) {
      var node = nodes.childNodes[i];
      if (i < start) {
        node.style.transform = "";
      } else if (node.classList.contains("removing")) {
        start++;
      } else {
        ui.refresh(node);
        node.classList.remove("drawinghidden");
        node._transform = str + (i - start) * 28 + "px)";
        node.style.transform = node._transform;
      }
    }
  }
  updatem(player) {
    if (player) {
      var start = 0;
      if (!player.classList.contains("linked2") || !ui.arena.classList.contains("nolink")) {
        start = 1;
      }
      ui.updatejm(player, player.node.marks, start, get.is.mobileMe(player));
    } else {
      for (var i = 0; i < game.players.length; i++) {
        ui.updatem(game.players[i]);
      }
    }
  }
  updatej(player) {
    if (player) {
      ui.updatejm(player, player.node.judges);
    } else {
      for (var i = 0; i < game.players.length; i++) {
        ui.updatej(game.players[i]);
      }
    }
  }
  updatehl() {
    if (!game.me) {
      return;
    }
    if (!ui.handcards1Container || !ui.handcards2Container) {
      return;
    }
    if (!ui.handcards1Container.childNodes.length) {
      return;
    }
    var hs1 = [], hs2 = [];
    for (var i = 0; i < ui.handcards1Container.firstChild.childElementCount; i++) {
      if (!ui.handcards1Container.firstChild.childNodes[i].classList.contains("removing")) {
        hs1.push(ui.handcards1Container.firstChild.childNodes[i]);
      }
    }
    for (var i = 0; i < ui.handcards2Container.firstChild.childElementCount; i++) {
      if (!ui.handcards2Container.firstChild.childNodes[i].classList.contains("removing")) {
        hs2.push(ui.handcards2Container.firstChild.childNodes[i]);
      }
    }
    const handcardPitch = (cards) => {
      if (cards.length && cards.every((card) => card.classList.contains("complete-face")) && cards[0].offsetWidth) {
        return cards[0].offsetWidth + 8;
      }
      return 112;
    };
    const pitch1 = handcardPitch(hs1);
    const pitch2 = handcardPitch(hs2);
    var offset1, offset12 = 0;
    if (!lib.config.fold_card) {
      offset1 = pitch1;
      ui.handcards1Container.classList.add("scrollh");
    } else {
      offset1 = Math.min(pitch1, (ui.handcards1Container.offsetWidth - pitch1 - 16) / (hs1.length - 1));
      if (hs1.length > 1 && offset1 < 32) {
        offset1 = 32;
        ui.handcards1Container.classList.add("scrollh");
      } else {
        ui.handcards1Container.classList.remove("scrollh");
      }
    }
    if (offset1 < 100) {
      offset12 = 100 - offset1;
    }
    var spread1 = ui.getSpreadOffset(hs1, { cardWidth: pitch1, currentMargin: offset1 });
    for (var i = 0; i < hs1.length; i++) {
      var x1 = i * offset1;
      if (spread1.spreadLeft || spread1.spreadRight) {
        if (i < spread1.spreadIndex) x1 -= spread1.spreadLeft;
        else if (i > spread1.spreadIndex) x1 += spread1.spreadRight;
      }
      var baseTransform1 = "translateX(" + x1 + "px)";
      hs1[i]._transform = baseTransform1;
      hs1[i].style.transform = hs1[i].classList.contains("selected") ? baseTransform1 + " translateY(-20px)" : baseTransform1;
      ui.refresh(hs1[i]);
      hs1[i].classList.remove("drawinghidden");
      if (offset12 > 40) {
        offset12 = 90 - hs1[i].node.info.offsetWidth;
        hs1[i].node.info.querySelector("span").style.display = "none";
        if (hs1[i].node.name.classList.contains("long")) {
          hs1[i].node.name.style.transform = "translateY(16px)  scale(0.85)";
          hs1[i].node.name.style.transformOrigin = "top left";
        } else {
          hs1[i].node.name.style.transform = "translateY(16px)";
        }
        hs1[i].node.info.style.transform = "translateX(-" + offset12 + "px) translateY(-3px)";
      } else {
        hs1[i].node.info.querySelector("span").style.display = "";
        hs1[i].node.name.style.transform = "";
        hs1[i].node.name.style.transformOrigin = "";
        hs1[i].node.info.style.transform = "translateX(-" + offset12 + "px)";
      }
    }
    ui.handcards1Container.firstChild.style.width = offset1 * (hs1.length - 1) + pitch1 + 6 + (spread1.spreadLeft + spread1.spreadRight) + "px";
    var offset2, offset22 = 0;
    if (!lib.config.fold_card) {
      offset2 = pitch2;
      ui.handcards2Container.classList.add("scrollh");
    } else {
      offset2 = Math.min(pitch2, (ui.handcards2Container.offsetWidth - pitch2 - 16) / (hs2.length - 1));
      if (hs2.length > 1 && offset2 < 32) {
        offset2 = 32;
        ui.handcards2Container.classList.add("scrollh");
      } else {
        ui.handcards2Container.classList.remove("scrollh");
      }
    }
    if (offset2 < 100) {
      offset22 = 100 - offset2;
    }
    var spread2 = ui.getSpreadOffset(hs2, { cardWidth: pitch2, currentMargin: offset2 });
    for (var i = 0; i < hs2.length; i++) {
      var x2 = i * offset2;
      if (spread2.spreadLeft || spread2.spreadRight) {
        if (i < spread2.spreadIndex) x2 -= spread2.spreadLeft;
        else if (i > spread2.spreadIndex) x2 += spread2.spreadRight;
      }
      var baseTransform2 = "translateX(" + x2 + "px)";
      hs2[i]._transform = baseTransform2;
      hs2[i].style.transform = hs2[i].classList.contains("selected") ? baseTransform2 + " translateY(-20px)" : baseTransform2;
      ui.refresh(hs2[i]);
      hs2[i].classList.remove("drawinghidden");
      if (offset22 > 40) {
        offset22 = 90 - hs2[i].node.info.offsetWidth;
        hs2[i].node.info.querySelector("span").style.display = "none";
        if (hs2[i].node.name.classList.contains("long")) {
          hs2[i].node.name.style.transform = "translateY(16px)  scale(0.85)";
          hs2[i].node.name.style.transformOrigin = "top left";
        } else {
          hs2[i].node.name.style.transform = "translateY(16px)";
        }
        hs2[i].node.info.style.transform = "translateX(-" + offset22 + "px) translateY(-3px)";
      } else {
        hs2[i].node.info.querySelector("span").style.display = "";
        hs2[i].node.name.style.transform = "";
        hs2[i].node.name.style.transformOrigin = "";
        hs2[i].node.info.style.transform = "translateX(-" + offset22 + "px)";
      }
    }
    ui.handcards2Container.firstChild.style.width = offset2 * (hs2.length - 1) + pitch2 + 6 + (spread2.spreadLeft + spread2.spreadRight) + "px";
  }
  updateh(compute) {
    if (!game.me) {
      return;
    }
    if (!ui.handcards1Container) {
      return;
    }
    if (lib.config.low_performance) {
      if (compute) {
        ui.updatehl();
        setTimeout(ui.updatehl, 1e3);
      }
      return;
    }
    if (compute) {
      ui.handcards1Container._handcardsWidth = ui.handcards1Container.offsetWidth;
      ui.handcards2Container._handcardsWidth = ui.handcards2Container.offsetWidth;
    }
    ui.updatehx(game.me.node.handcards1);
    ui.updatehx(game.me.node.handcards2);
  }
  updatehx(node) {
    var width = node.parentNode._handcardsWidth;
    var num = node.childElementCount - node.getElementsByClassName("removing").length;
    node.classList.remove("fold0");
    node.classList.remove("fold1");
    node.classList.remove("fold2");
    node.classList.remove("fold3");
    if (num * 78 + 40 >= width) {
      node.classList.add("fold3");
    } else if (num * 93 + 25 >= width) {
      node.classList.add("fold2");
    } else if (num * 112 + 6 >= width) {
      node.classList.add("fold1");
    } else {
      node.classList.add("fold0");
    }
  }
  isGuozhanPortrait() {
    const { offsetWidth: width, offsetHeight: height } = document.documentElement;
    return width > 0 && width <= 600 && height > width && get.mode() === "guozhan" && ["mobile", "newlayout", "long", "long2", "nova"].includes(game.layout);
  }
  updated() {
    const { offsetWidth: width, offsetHeight: height } = document.documentElement;
    const seats = Number(ui.arena?.dataset.number);
    const portrait = !!seats && ui.isGuozhanPortrait();
    if (ui.window) {
      ui.window.classList.toggle("guozhan-portrait", portrait);
      if (portrait) ui.window.dataset.portraitLayout = game.layout;
      else delete ui.window.dataset.portraitLayout;
    }
    if (portrait) {
      game.deviceZoom = Math.floor(100 * Math.min(width / 560, height / 1100, 1)) / 100;
      return;
    }
    game.deviceZoom = width < 900 || height < 500 ? Math.min(Math.round(width / 98) / 10, Math.round(height / 50) / 10) : 1;
    if ((seats === 7 || seats === 8) && get.mode() === "guozhan") {
      const frame = { short: 180, default: 196, long: 210 }[ui.arena.dataset.player_height_nova] ?? 196;
      const minHeight = { nova: 3.5 * frame, newlayout: 600, mobile: 570 }[game.layout];
      if (minHeight) game.deviceZoom = Math.min(game.deviceZoom, Math.floor(100 * height / minHeight) / 100);
    }
  }
  updatez() {
    var width = document.documentElement.offsetWidth;
    var height = document.documentElement.offsetHeight;
    var zoom = game.documentZoom;
    const scale = Math.floor(zoom * 100) / 100;
    document.body.style.setProperty("--game-ui-scale", scale);
    if (zoom != 1) {
      document.body.style.width = Math.round(width / zoom) + "px";
      document.body.style.height = Math.round(height / zoom) + "px";
      document.body.style.transform = "scale(" + scale + ")";
    } else {
      document.body.style.width = width + "px";
      document.body.style.height = height + "px";
      document.body.style.transform = "";
    }
    if (ui.connectStartBar?.isConnected && ui.connectStartButton?.isConnected) {
      ui.updateConnectPlayerPositions();
    }
  }
  update() {
    for (var i = 0; i < ui.updates.length; i++) {
      ui.updates[i]();
    }
    if (ui.dialog && !ui.dialog.classList.contains("noupdate")) {
      if (game.chess) {
        if (ui.dialog.content.scrollHeight < 240 && (!ui.dialog.buttons || !ui.dialog.buttons.length) && !ui.dialog.forcebutton) {
          ui.dialog.style.height = ui.dialog.content.offsetHeight + "px";
          ui.dialog.classList.add("slim");
        } else {
          ui.dialog.style.height = "";
          ui.dialog.classList.remove("slim");
        }
      } else {
        if ((!ui.dialog.buttons || !ui.dialog.buttons.length) && !ui.dialog.forcebutton && ui.dialog.classList.contains("fullheight") == false && get.mode() != "stone") {
          if (!ui.dialog.classList.contains("addNewRow")) {
            ui.dialog.classList.add("nobutton");
          }
          if (ui.dialog.content.offsetHeight < 240) {
            if (!ui.dialog._heightset) {
              ui.dialog._heightset = ui.dialog.style.height || true;
            }
            ui.dialog.style.height = ui.dialog.content.offsetHeight + "px";
            if (lib.config.show_log != "off") {
              ui.dialog.classList.add("scroll1");
              ui.dialog.classList.add("scroll2");
              return;
            }
          } else {
            if (typeof ui.dialog._heightset == "string") {
              ui.dialog.style.height = ui.dialog._heightset;
            } else if (ui.dialog._heightset) {
              ui.dialog.style.height = "";
            }
            delete ui.dialog._heightset;
          }
        } else {
          if (typeof ui.dialog._heightset == "string") {
            ui.dialog.style.height = ui.dialog._heightset;
          } else if (ui.dialog._heightset) {
            ui.dialog.style.height = "";
          }
          delete ui.dialog._heightset;
          if (!ui.dialog.classList.contains("addNewRow")) {
            ui.dialog.classList.remove("nobutton");
          }
        }
      }
      var height1 = ui.dialog.content.offsetHeight;
      var height2 = ui.dialog.contentContainer.offsetHeight;
      if (game.chess) {
        if (height1 < 240) {
          ui.dialog.style.height = height1 + "px";
        }
      } else {
        if (!ui.dialog.forcebutton && !ui.dialog._scrollset && (height1 <= 190 || height2 >= height1 && height2 >= 210)) {
          ui.dialog.classList.remove("scroll1");
          ui.dialog.classList.remove("scroll2");
        } else {
          ui.dialog.classList.add("scroll1");
          ui.dialog.classList.add("scroll2");
          if (game.layout != "default") {
            ui.dialog.style.height = Math.min(height1, (game.layout == "long2" || game.layout == "nova") && ui.arena.classList.contains("choose-character") ? 380 : 350) + "px";
            ui.dialog._scrollset = true;
          }
        }
        if (game.layout == "long2" || game.layout == "nova") {
          if (height1 + 240 >= ui.arena.offsetHeight) {
            ui.dialog.classList.add("scroll3");
          } else {
            ui.dialog.classList.remove("scroll3");
          }
        }
      }
    }
  }
  recycle(node, key) {
    if (!ui._recycle) {
      ui._recycle = {};
    }
    if (typeof node == "string") {
      return ui._recycle[node];
    }
    ui._recycle[key] = node;
  }
  /**
   * @author curpond
   * @author Tipx-L
   * @param {number} [numberOfPlayers]
   */
  updateConnectPlayerPositions(numberOfPlayers) {
    if (typeof numberOfPlayers != "number") {
      const configOL = lib.configOL;
      numberOfPlayers = parseInt(configOL.player_number) || configOL.number;
    }
    if (!numberOfPlayers) {
      return;
    }
    const playerPositions = ui.playerPositions;
    playerPositions.forEach((position) => {
      game.dynamicStyle.remove(position);
    });
    playerPositions.length = 0;
    const temporaryPlayer = ui.create.div(".player.connect", ui.window).hide();
    const computedStyle = getComputedStyle(temporaryPlayer);
    const halfWidth = parseFloat(computedStyle.width) / 2;
    const halfHeight = parseFloat(computedStyle.height) / 2;
    temporaryPlayer.remove();
    const halfNumberOfPlayers = Math.round(numberOfPlayers / 2);
    const upperPercentage = 100 / (halfNumberOfPlayers + 1);
    const frame = ui.window.getBoundingClientRect();
    const top = ui.connectStartBar.getBoundingClientRect().bottom - frame.top;
    const bottom = ui.connectStartButton.getBoundingClientRect().top - frame.top;
    const rowHeight = (bottom - top) / 2;
    const firstRow = top + rowHeight / 2;
    const uiScale = frame.height / ui.window.offsetHeight;
    const scale = Math.min(1, 10 / numberOfPlayers, (rowHeight - 8) / (2 * halfHeight * uiScale));
    for (let ordinal = 0; ordinal < halfNumberOfPlayers; ordinal++) {
      const selector = `#window>.player.connect[data-position='${ordinal}']`;
      const css = {
        left: `calc(${upperPercentage * (ordinal + 1)}% - ${halfWidth}px)`,
        top: `${firstRow / uiScale - halfHeight}px`
      };
      if (scale < 1) {
        css["transform"] = `scale(${scale})`;
      }
      game.dynamicStyle.add(selector, css);
      playerPositions.push(selector);
    }
    const lowerPercentage = 100 / (numberOfPlayers - halfNumberOfPlayers + 1);
    for (let ordinal = halfNumberOfPlayers; ordinal < numberOfPlayers; ordinal++) {
      const selector = `#window>.player.connect[data-position='${ordinal}']`;
      const css = {
        left: `calc(${lowerPercentage * (ordinal - halfNumberOfPlayers + 1)}% - ${halfWidth}px)`,
        top: `${(firstRow + rowHeight) / uiScale - halfHeight}px`
      };
      if (scale < 1) {
        css["transform"] = `scale(${scale})`;
      }
      game.dynamicStyle.add(selector, css);
      playerPositions.push(selector);
    }
  }
  /**
   * @author curpond
   * @author Tipx-L
   * @param {number} [numberOfPlayers]
   */
  updatePlayerPositions(numberOfPlayers) {
    if (typeof numberOfPlayers != "number") {
      numberOfPlayers = ui.arena.dataset.number;
    }
    if (!numberOfPlayers || numberOfPlayers <= 8) {
      return;
    }
    const playerPositions = ui.playerPositions;
    playerPositions.forEach((position) => {
      game.dynamicStyle.remove(position);
    });
    playerPositions.length = 0;
    const temporaryPlayer = ui.create.div(".player", ui.arena).hide();
    const computedStyle = getComputedStyle(temporaryPlayer);
    const scale = 6 / numberOfPlayers;
    const quarterHeight = parseFloat(computedStyle.height) / 4 * scale;
    const halfWidth = parseFloat(computedStyle.width) / 2;
    temporaryPlayer.remove();
    const columnCount = numberOfPlayers - 1;
    const percentage = 90 / (columnCount - 1);
    for (let ordinal = 1; ordinal < numberOfPlayers; ordinal++) {
      const reversedOrdinal = columnCount - ordinal;
      const top = Math.max(0, Math.round(numberOfPlayers / 5) - Math.min(Math.abs(ordinal - 1), Math.abs(reversedOrdinal))) * quarterHeight;
      const selector = `#arena[data-number='${numberOfPlayers}']>.player[data-position='${ordinal}']`;
      game.dynamicStyle.add(selector, {
        left: `calc(${percentage * reversedOrdinal + 5}% - ${halfWidth}px)`,
        top: `${top}px`,
        transform: `scale(${scale})`
      });
      playerPositions.push(selector);
    }
  }
  updateRoundNumber(roundNumber, cardPileNumber) {
    if (ui.cardPileNumber) {
      ui.cardPileNumber.innerHTML = `${roundNumber}轮 剩余牌: ${cardPileNumber}`;
    }
  }
}
let ui = new UI();
let setUI = (instance) => {
  ui = instance || new UI();
  if (lib.config.dev) {
    window.ui = ui;
  }
};
export {
  UI,
  setUI,
  ui
};
