import { defineComponent, ref, watch, onMounted, onBeforeUnmount, openBlock, createElementBlock, withModifiers, createElementVNode, unref, createCommentVNode, toDisplayString, Fragment, renderList, normalizeClass, createVNode, createBlock, createTextVNode, withDirectives, vModelText, withCtx } from "vue";
import "../../../noname.js";
import { handbook } from "./academy.js";
import { display, table, generals, cards, volume, sound } from "./guozhanSettings.js";
import DisplayPreview from "./DisplayPreview.vue.js";
import SettingRows from "./SettingRows.vue.js";
import { lib } from "../../library/index.js";
import { game } from "../../game/index.js";
import { get } from "../../get/index.js";
import { _status } from "../../status/index.js";
import { ui } from "../../ui/index.js";
const _hoisted_1 = {
  key: 0,
  class: "categories",
  "aria-label": "显示与操作分类"
};
const _hoisted_2 = ["aria-pressed", "onClick"];
const _hoisted_3 = {
  key: 0,
  class: "actions",
  "aria-label": "对局操作"
};
const _hoisted_4 = ["disabled"];
const _hoisted_5 = {
  class: "volume",
  "aria-labelledby": "quick-audio-title"
};
const _hoisted_6 = {
  class: "quick-links",
  "aria-label": "设置"
};
const _hoisted_7 = ["checked"];
const _hoisted_8 = {
  key: 0,
  class: "styles",
  "aria-label": "主页样式"
};
const _hoisted_9 = ["aria-pressed", "onClick"];
const _hoisted_10 = ["src"];
const _hoisted_11 = {
  key: 2,
  class: "note"
};
const _hoisted_12 = {
  key: 3,
  class: "note"
};
const _hoisted_13 = { key: 4 };
const _hoisted_14 = ["value"];
const _hoisted_15 = ["disabled"];
const _hoisted_16 = ["innerHTML"];
const _hoisted_17 = {
  key: 1,
  class: "note",
  role: "status"
};
const _hoisted_18 = { key: 7 };
const _hoisted_19 = {
  key: 1,
  class: "actions end"
};
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "GuozhanSettings",
  props: {
    playing: { type: Boolean },
    online: { type: Boolean },
    waiting: { type: Boolean }
  },
  emits: ["close", "legacy", "style-change", "match-settings"],
  setup(__props, { expose: __expose, emit: __emit }) {
    const props = __props;
    const emit = __emit;
    const panel = ref();
    const heading = ref();
    const titles = { home: "设置", quick: "快捷菜单", controls: "操作设置", network: "联机资料与网络", display: "界面设置", advanced: "高级设置", help: "国战规则", book: "新手手册" };
    const categories = { 手牌: cards, 武将: generals, 背景: table, 操作: display };
    const categoryNames = Object.keys(categories);
    categoryNames.unshift("主页");
    const category = ref("操作");
    const styles = { style1: "武将竖牌", style2: "铁骑方阵" };
    const style = ref(lib.config.splash_style);
    function selectStyle(id) {
      style.value = id;
      game.saveConfig("splash_style", id);
      emit("style-change", id);
    }
    const root = props.playing ? "quick" : "home";
    const page = ref(root);
    const help = ref("");
    const helpStatus = ref("");
    watch(page, () => {
      if (panel.value?.open) heading.value?.focus();
    }, { flush: "post" });
    const zoom = ref(lib.config.ui_zoom || "100%");
    const sizes = [.../* @__PURE__ */ new Set(["75%", "85%", "90%", "100%", "110%", "125%", "150%", zoom.value])].sort((a, b) => parseInt(a) - parseInt(b));
    const nickname = ref(lib.config.connect_nickname || "无名玩家");
    const hall = ref(get.config("hall_ip", "connect") || lib.hallURL);
    function saveNickname() {
      const name = nickname.value.replace(/[<>&]/g, "");
      nickname.value = !name || get.is.banWords(name) ? "无名玩家" : name;
      game.saveConfig("connect_nickname", nickname.value);
      game.saveConfig("connect_nickname", nickname.value, "connect");
    }
    function saveHall() {
      hall.value ||= lib.hallURL;
      game.saveConfig("hall_ip", hall.value, "connect");
    }
    function toggleHall(event) {
      lib.mode.connect.config.hall_button.onclick(event.target.checked);
    }
    function changeZoom(event) {
      const select = event.target;
      lib.configMenu.appearence.config.ui_zoom.onblur({ target: { innerText: select.value } });
      zoom.value = select.value = lib.config.ui_zoom || "100%";
    }
    function open(initial = root) {
      page.value = initial;
      category.value = initial === "display" ? "主页" : "操作";
      zoom.value = lib.config.ui_zoom || "100%";
      panel.value?.showModal();
    }
    function close() {
      panel.value?.close();
    }
    async function openHelp() {
      page.value = "help";
      if (help.value) return;
      helpStatus.value = "正在加载规则…";
      try {
        const url = new URL("mode/guozhan/src/help/index.js", document.baseURI).href;
        const { default: rules } = await import(
          /* @vite-ignore */
          url
        );
        help.value = rules["国战模式"];
      } catch {
        helpStatus.value = "规则说明加载失败，返回后可重试。";
      }
    }
    function back() {
      if (page.value === "book") page.value = "help";
      else if (page.value === "help") page.value = "advanced";
      else if (page.value === root) close();
      else page.value = root;
    }
    function outside(event) {
      if (event.target === panel.value) close();
    }
    async function run(action) {
      const pause = _status.pauseManager.pause2;
      ui.click.shortcut(false);
      await pause;
      action();
    }
    function leave(home) {
      if (!props.waiting && !_status.over && !confirm(home ? "结束当前对局并返回主屏？" : "放弃当前对局并重新开始？")) return;
      if (home) game.returnToSplash();
      else game.restartOnlineRoom();
    }
    onMounted(() => {
      if (props.playing) open();
    });
    onBeforeUnmount(close);
    __expose({ open });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("dialog", {
        ref_key: "panel",
        ref: panel,
        class: "gz-settings",
        "aria-labelledby": "settings-title",
        onTouchstart: _cache[15] || (_cache[15] = withModifiers(() => {
        }, ["stop"])),
        onTouchend: _cache[16] || (_cache[16] = withModifiers(() => {
        }, ["stop"])),
        onTouchmove: _cache[17] || (_cache[17] = withModifiers(() => {
        }, ["stop"])),
        onWheel: _cache[18] || (_cache[18] = withModifiers(() => {
        }, ["stop"])),
        onKeydown: _cache[19] || (_cache[19] = withModifiers(() => {
        }, ["stop"])),
        onCancel: withModifiers(back, ["prevent"]),
        onClick: withModifiers(outside, ["stop"]),
        onClose: _cache[20] || (_cache[20] = ($event) => emit("close"))
      }, [
        createElementVNode("header", null, [
          page.value !== unref(root) ? (openBlock(), createElementBlock("button", {
            key: 0,
            class: "back",
            onClick: back
          }, "返回")) : createCommentVNode("", true),
          createElementVNode("h2", {
            id: "settings-title",
            ref_key: "heading",
            ref: heading,
            tabindex: "-1"
          }, toDisplayString(titles[page.value]), 513),
          createElementVNode("button", {
            class: "resume",
            onClick: close
          }, toDisplayString(__props.playing && !__props.waiting ? "继续游戏" : "完成"), 1)
        ]),
        page.value === "display" ? (openBlock(), createElementBlock("nav", _hoisted_1, [
          (openBlock(true), createElementBlock(Fragment, null, renderList(unref(categoryNames), (name) => {
            return openBlock(), createElementBlock("button", {
              key: name,
              "aria-pressed": category.value === name,
              onClick: ($event) => category.value = name
            }, toDisplayString(name), 9, _hoisted_2);
          }), 128))
        ])) : createCommentVNode("", true),
        (openBlock(), createElementBlock("main", {
          key: page.value === "display" ? category.value : page.value,
          class: normalizeClass(page.value)
        }, [
          page.value === "quick" ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
            !__props.waiting ? (openBlock(), createElementBlock("section", _hoisted_3, [
              createElementVNode("button", {
                onClick: _cache[0] || (_cache[0] = ($event) => run(unref(ui).click.auto)),
                disabled: unref(ui).auto?.classList.contains("hidden")
              }, toDisplayString(unref(_status).auto ? "取消托管" : "托管"), 9, _hoisted_4),
              createElementVNode("button", {
                onClick: _cache[1] || (_cache[1] = ($event) => run(unref(ui).click.pause))
              }, "记录")
            ])) : (openBlock(), createElementBlock("button", {
              key: 1,
              class: "link network-link",
              onClick: _cache[2] || (_cache[2] = ($event) => page.value = "network")
            }, "联机资料与网络")),
            createElementVNode("section", _hoisted_5, [
              _cache[21] || (_cache[21] = createElementVNode("h3", { id: "quick-audio-title" }, "声音", -1)),
              createVNode(SettingRows, { fields: unref(volume) }, null, 8, ["fields"])
            ]),
            createElementVNode("nav", _hoisted_6, [
              createElementVNode("button", {
                class: "link",
                onClick: _cache[3] || (_cache[3] = ($event) => page.value = "controls")
              }, "操作设置"),
              createElementVNode("button", {
                class: "link",
                onClick: _cache[4] || (_cache[4] = ($event) => page.value = "advanced")
              }, "高级设置")
            ])
          ], 64)) : page.value === "controls" ? (openBlock(), createBlock(SettingRows, {
            key: 1,
            fields: unref(display)
          }, null, 8, ["fields"])) : page.value === "network" ? (openBlock(), createElementBlock(Fragment, { key: 2 }, [
            createElementVNode("label", null, [
              _cache[22] || (_cache[22] = createTextVNode("联机昵称 ", -1)),
              withDirectives(createElementVNode("input", {
                "onUpdate:modelValue": _cache[5] || (_cache[5] = ($event) => nickname.value = $event),
                maxlength: "12",
                onChange: saveNickname
              }, null, 544), [
                [
                  vModelText,
                  nickname.value,
                  void 0,
                  { trim: true }
                ]
              ])
            ]),
            createElementVNode("label", null, [
              _cache[23] || (_cache[23] = createTextVNode("联机大厅 ", -1)),
              withDirectives(createElementVNode("input", {
                "onUpdate:modelValue": _cache[6] || (_cache[6] = ($event) => hall.value = $event),
                placeholder: "IP:8083",
                onChange: saveHall
              }, null, 544), [
                [
                  vModelText,
                  hall.value,
                  void 0,
                  { trim: true }
                ]
              ])
            ]),
            createElementVNode("label", null, [
              _cache[24] || (_cache[24] = createTextVNode("显示大厅按钮 ", -1)),
              createElementVNode("input", {
                type: "checkbox",
                role: "switch",
                checked: unref(get).config("hall_button", "connect"),
                onChange: toggleHall
              }, null, 40, _hoisted_7)
            ])
          ], 64)) : page.value === "home" ? (openBlock(), createElementBlock(Fragment, { key: 3 }, [
            createElementVNode("button", {
              class: "link",
              onClick: _cache[7] || (_cache[7] = ($event) => {
                close();
                emit("match-settings");
              })
            }, "对局规则"),
            createVNode(SettingRows, { fields: unref(volume) }, null, 8, ["fields"]),
            createElementVNode("button", {
              class: "link",
              onClick: _cache[8] || (_cache[8] = ($event) => page.value = "display")
            }, "显示与操作"),
            createElementVNode("button", {
              class: "link",
              onClick: _cache[9] || (_cache[9] = ($event) => page.value = "advanced")
            }, "高级设置")
          ], 64)) : page.value === "display" ? (openBlock(), createElementBlock(Fragment, { key: 4 }, [
            category.value === "主页" ? (openBlock(), createElementBlock("section", _hoisted_8, [
              (openBlock(), createElementBlock(Fragment, null, renderList(styles, (name, id) => {
                return createElementVNode("button", {
                  key: id,
                  "aria-pressed": style.value === id,
                  onClick: ($event) => selectStyle(id)
                }, [
                  createElementVNode("img", {
                    src: unref(lib).assetURL + "image/splash/" + id + ".jpg",
                    alt: ""
                  }, null, 8, _hoisted_10),
                  createTextVNode(" " + toDisplayString(name), 1)
                ], 8, _hoisted_9);
              }), 64))
            ])) : (openBlock(), createBlock(SettingRows, {
              key: 1,
              fields: categories[category.value]
            }, {
              default: withCtx(({ values }) => [
                category.value !== "操作" ? (openBlock(), createBlock(DisplayPreview, {
                  key: 0,
                  category: category.value,
                  values
                }, null, 8, ["category", "values"])) : createCommentVNode("", true)
              ]),
              _: 1
            }, 8, ["fields"])),
            category.value === "手牌" ? (openBlock(), createElementBlock("p", _hoisted_11, "隐藏卡牌背景后，重开对局即可看到纯文字牌面。")) : createCommentVNode("", true),
            category.value === "武将" ? (openBlock(), createElementBlock("p", _hoisted_12, "左侧展示本机玩家的双将牌（主副将均已明置）。")) : createCommentVNode("", true),
            category.value === "操作" ? (openBlock(), createElementBlock("label", _hoisted_13, [
              _cache[25] || (_cache[25] = createTextVNode("界面缩放 ", -1)),
              createElementVNode("select", {
                value: zoom.value,
                onChange: changeZoom
              }, [
                (openBlock(true), createElementBlock(Fragment, null, renderList(unref(sizes), (size) => {
                  return openBlock(), createElementBlock("option", { key: size }, toDisplayString(size), 1);
                }), 128))
              ], 40, _hoisted_14)
            ])) : createCommentVNode("", true)
          ], 64)) : page.value === "advanced" ? (openBlock(), createElementBlock(Fragment, { key: 5 }, [
            createVNode(SettingRows, { fields: unref(sound) }, null, 8, ["fields"]),
            __props.playing ? (openBlock(), createElementBlock("button", {
              key: 0,
              class: "link",
              disabled: !unref(ui).click.configMenu,
              onClick: _cache[10] || (_cache[10] = ($event) => unref(ui).click.legacyConfig())
            }, "旧版菜单", 8, _hoisted_15)) : (openBlock(), createElementBlock("button", {
              key: 1,
              class: "link",
              onClick: _cache[11] || (_cache[11] = ($event) => {
                close();
                emit("legacy");
              })
            }, "开局并打开旧版菜单")),
            !__props.playing ? (openBlock(), createElementBlock("button", {
              key: 2,
              class: "link help-link",
              onClick: openHelp
            }, "国战规则")) : createCommentVNode("", true)
          ], 64)) : page.value === "help" ? (openBlock(), createElementBlock(Fragment, { key: 6 }, [
            createElementVNode("button", {
              class: "link",
              onClick: _cache[12] || (_cache[12] = ($event) => page.value = "book")
            }, "新手手册 · 常用牌和联机"),
            help.value ? (openBlock(), createElementBlock("article", {
              key: 0,
              innerHTML: help.value
            }, null, 8, _hoisted_16)) : (openBlock(), createElementBlock("p", _hoisted_17, toDisplayString(helpStatus.value), 1))
          ], 64)) : page.value === "book" ? (openBlock(), createElementBlock("section", _hoisted_18, [
            (openBlock(true), createElementBlock(Fragment, null, renderList(unref(handbook), ([title, body]) => {
              return openBlock(), createElementBlock("article", { key: title }, [
                createElementVNode("b", null, toDisplayString(title), 1),
                createElementVNode("p", null, toDisplayString(body), 1)
              ]);
            }), 128))
          ])) : createCommentVNode("", true)
        ], 2)),
        page.value === "quick" ? (openBlock(), createElementBlock("footer", _hoisted_19, [
          !__props.online ? (openBlock(), createElementBlock("button", {
            key: 0,
            class: "restart",
            onClick: _cache[13] || (_cache[13] = ($event) => leave(false))
          }, "重新开始")) : createCommentVNode("", true),
          createElementVNode("button", {
            onClick: _cache[14] || (_cache[14] = ($event) => leave(true))
          }, "返回主屏")
        ])) : createCommentVNode("", true)
      ], 544);
    };
  }
});
export {
  _sfc_main as default
};
