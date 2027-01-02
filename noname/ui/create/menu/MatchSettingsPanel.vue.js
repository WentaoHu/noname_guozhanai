import { useModel, computed, openBlock, createElementBlock, createElementVNode, toDisplayString, renderSlot, Fragment, renderList, normalizeClass, createCommentVNode, createTextVNode, unref, mergeModels } from "vue";
import "../../../../noname.js";
import { rosterFactions, rosterExpansionSwitches, canEnableJin } from "../../../../mode/guozhan/src/pool.js";
import { isHanjinDeck } from "../../../../mode/guozhan/src/info/hanjinPile.js";
import { lib } from "../../../library/index.js";
const _hoisted_1 = ["aria-label"];
const _hoisted_2 = {
  class: "tabs",
  role: "navigation",
  "aria-label": "对局设置分类"
};
const _hoisted_3 = ["aria-pressed", "onClick"];
const _hoisted_4 = { key: 0 };
const _hoisted_5 = {
  key: 1,
  class: "line",
  "data-setting-path": "player_number"
};
const _hoisted_6 = ["value", "disabled"];
const _hoisted_7 = ["value"];
const _hoisted_8 = {
  class: "line",
  "data-setting-path": "choice_num"
};
const _hoisted_9 = ["value", "disabled"];
const _hoisted_10 = ["value"];
const _hoisted_11 = { class: "line" };
const _hoisted_12 = ["checked", "disabled"];
const _hoisted_13 = {
  key: 2,
  class: "line",
  "data-setting-path": "observe"
};
const _hoisted_14 = ["checked", "disabled"];
const _hoisted_15 = ["aria-label"];
const _hoisted_16 = ["data-setting-path", "disabled", "aria-checked", "onClick"];
const _hoisted_17 = { key: 0 };
const _hoisted_18 = { class: "decks" };
const _hoisted_19 = ["aria-label", "aria-description", "aria-pressed", "disabled", "onClick"];
const _hoisted_20 = ["src"];
const _hoisted_21 = { key: 0 };
const _hoisted_22 = {
  key: 1,
  class: "line"
};
const _hoisted_23 = ["checked", "disabled"];
const _hoisted_24 = { key: 2 };
const _hoisted_25 = ["checked", "disabled", "onChange"];
const jin = "guozhanPool.factions.jin";
const adaptation = "guozhanPool.hanjinAdaptation";
const _sfc_main = {
  __name: "MatchSettingsPanel",
  props: /* @__PURE__ */ mergeModels({
    title: String,
    fields: Object,
    read: Function,
    write: Function,
    readonly: Function,
    local: Boolean
  }, {
    "tab": { default: "模式" },
    "tabModifiers": {}
  }),
  emits: ["update:tab"],
  setup(__props) {
    const props = __props;
    const tab = useModel(__props, "tab");
    const decks = [
      ["normal", "原版", "经典势备牌堆", "sha"],
      ["hanjin_shibei", "汉晋势备", "保留合纵，不启用应变", "zhuge"],
      ["hanjin", "汉晋应变", "支持应变与晋势力", "tongque"]
    ];
    const groups = computed(
      () => [
        { title: "势力", paths: rosterFactions.map((id) => "guozhanPool.factions." + id) },
        { title: "分包", paths: rosterExpansionSwitches.map(([, id]) => "guozhanPool.packs." + id) },
        { title: "特殊规则", paths: ["jun", "wild", "jilinqianyi", "commanders"].map((id) => "guozhanPool." + id) }
      ].map((group) => ({ ...group, paths: group.paths.filter((path) => props.fields[path] && (props.local || path !== "guozhanPool.jilinqianyi")) }))
    );
    const equipment = computed(() => Object.keys(props.fields).filter((key) => key.startsWith("guozhanPool.hanjinLordDisabled.")));
    const mode = computed(() => props.read("guozhan_mode"));
    function locked(path) {
      return path === jin && !canEnableJin(props.read("guozhanPool") ?? {}, mode.value);
    }
    function disabled(path) {
      return !props.fields[path]?.writable || props.readonly?.() || locked(path);
    }
    function toggle(path) {
      props.write(path, !props.read(path));
    }
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("section", {
        class: "panel ds-editor",
        "aria-label": __props.title
      }, [
        createElementVNode("header", null, [
          createElementVNode("h2", null, toDisplayString(__props.title), 1),
          renderSlot(_ctx.$slots, "status")
        ]),
        createElementVNode("section", _hoisted_2, [
          (openBlock(), createElementBlock(Fragment, null, renderList(["模式", "武将", "卡牌"], (name) => {
            return createElementVNode("button", {
              key: name,
              "aria-pressed": tab.value === name,
              class: normalizeClass({ active: tab.value === name }),
              onClick: ($event) => tab.value = name
            }, toDisplayString(name), 11, _hoisted_3);
          }), 64))
        ]),
        (openBlock(), createElementBlock("main", { key: tab.value }, [
          tab.value === "模式" ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
            !__props.local ? (openBlock(), createElementBlock("h3", _hoisted_4, "八人国战")) : createCommentVNode("", true),
            __props.local && __props.fields.player_number ? (openBlock(), createElementBlock("label", _hoisted_5, [
              _cache[5] || (_cache[5] = createTextVNode("对局人数 ", -1)),
              createElementVNode("select", {
                value: __props.read("player_number"),
                disabled: disabled("player_number"),
                onChange: _cache[0] || (_cache[0] = ($event) => __props.write("player_number", $event.target.value))
              }, [
                (openBlock(true), createElementBlock(Fragment, null, renderList(__props.fields.player_number.items, (label, value) => {
                  return openBlock(), createElementBlock("option", {
                    key: value,
                    value
                  }, toDisplayString(label), 9, _hoisted_7);
                }), 128))
              ], 40, _hoisted_6)
            ])) : createCommentVNode("", true),
            createElementVNode("label", _hoisted_8, [
              _cache[6] || (_cache[6] = createTextVNode("候选武将数 ", -1)),
              createElementVNode("select", {
                value: __props.read("choice_num"),
                disabled: disabled("choice_num"),
                onChange: _cache[1] || (_cache[1] = ($event) => __props.write("choice_num", $event.target.value))
              }, [
                (openBlock(true), createElementBlock(Fragment, null, renderList(__props.fields.choice_num.values, (n) => {
                  return openBlock(), createElementBlock("option", {
                    key: n,
                    value: n
                  }, toDisplayString(__props.fields.choice_num.items?.[n] ?? n), 9, _hoisted_10);
                }), 128))
              ], 40, _hoisted_9)
            ]),
            createElementVNode("label", _hoisted_11, [
              _cache[7] || (_cache[7] = createTextVNode("启用手气卡", -1)),
              createElementVNode("input", {
                type: "checkbox",
                role: "switch",
                checked: __props.read("change_card"),
                disabled: disabled("change_card"),
                onChange: _cache[2] || (_cache[2] = ($event) => toggle("change_card"))
              }, null, 40, _hoisted_12)
            ]),
            __props.fields.observe?.writable ? (openBlock(), createElementBlock("label", _hoisted_13, [
              _cache[8] || (_cache[8] = createTextVNode("允许旁观", -1)),
              createElementVNode("input", {
                type: "checkbox",
                role: "switch",
                checked: __props.read("observe"),
                disabled: disabled("observe"),
                onChange: _cache[3] || (_cache[3] = ($event) => toggle("observe"))
              }, null, 40, _hoisted_14)
            ])) : createCommentVNode("", true)
          ], 64)) : createCommentVNode("", true),
          tab.value === "武将" ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [
            renderSlot(_ctx.$slots, "roster"),
            (openBlock(true), createElementBlock(Fragment, null, renderList(groups.value, (group) => {
              return openBlock(), createElementBlock("section", {
                key: group.title,
                "aria-label": group.title
              }, [
                createElementVNode("h3", null, toDisplayString(group.title), 1),
                createElementVNode("section", {
                  class: normalizeClass(["choices", { "local-special-choices": __props.local && group.title === "特殊规则" }])
                }, [
                  (openBlock(true), createElementBlock(Fragment, null, renderList(group.paths, (path) => {
                    return openBlock(), createElementBlock("button", {
                      key: path,
                      role: "switch",
                      "data-setting-path": path,
                      disabled: disabled(path),
                      "aria-checked": !!__props.read(path) && !locked(path),
                      onClick: ($event) => toggle(path)
                    }, toDisplayString(path.endsWith(".commanders") ? "启用统领" : __props.fields[path].label), 9, _hoisted_16);
                  }), 128))
                ], 2),
                group.title === "势力" ? (openBlock(), createElementBlock("small", _hoisted_17, toDisplayString(locked(jin) ? "晋需要选择汉晋应变并启用应变。" : "超过四个势力时，每局随机保留四个。"), 1)) : createCommentVNode("", true)
              ], 8, _hoisted_15);
            }), 128))
          ], 64)) : createCommentVNode("", true),
          tab.value === "卡牌" ? (openBlock(), createElementBlock(Fragment, { key: 2 }, [
            renderSlot(_ctx.$slots, "cards"),
            createElementVNode("section", _hoisted_18, [
              (openBlock(), createElementBlock(Fragment, null, renderList(decks, ([id, label, desc, image]) => {
                return createElementVNode("button", {
                  key: id,
                  class: "deck",
                  "aria-label": label,
                  "aria-description": desc,
                  "aria-pressed": mode.value === id,
                  disabled: disabled("guozhan_mode"),
                  onClick: ($event) => __props.write("guozhan_mode", id)
                }, [
                  createElementVNode("img", {
                    alt: "",
                    src: unref(lib).assetURL + "image/card/" + image + ".png"
                  }, null, 8, _hoisted_20),
                  createElementVNode("b", null, toDisplayString(label), 1),
                  createElementVNode("small", null, toDisplayString(desc), 1),
                  _cache[9] || (_cache[9] = createElementVNode("span", null, null, -1))
                ], 8, _hoisted_19);
              }), 64))
            ]),
            !decks.some(([id]) => mode.value === id) ? (openBlock(), createElementBlock("small", _hoisted_21, "当前使用其他牌堆，选择后切换。")) : createCommentVNode("", true),
            mode.value === "hanjin" ? (openBlock(), createElementBlock("label", _hoisted_22, [
              _cache[10] || (_cache[10] = createTextVNode("启用应变", -1)),
              createElementVNode("input", {
                type: "checkbox",
                role: "switch",
                checked: __props.read(adaptation),
                disabled: disabled(adaptation),
                onChange: _cache[4] || (_cache[4] = ($event) => toggle(adaptation))
              }, null, 40, _hoisted_23)
            ])) : createCommentVNode("", true),
            unref(isHanjinDeck)(mode.value) && equipment.value.length ? (openBlock(), createElementBlock("details", _hoisted_24, [
              _cache[11] || (_cache[11] = createElementVNode("summary", null, "君主装备", -1)),
              (openBlock(true), createElementBlock(Fragment, null, renderList(equipment.value, (path) => {
                return openBlock(), createElementBlock("label", {
                  key: path,
                  class: "line"
                }, [
                  createTextVNode("禁用" + toDisplayString(__props.fields[path].label) + " ", 1),
                  createElementVNode("input", {
                    type: "checkbox",
                    role: "switch",
                    checked: __props.read(path),
                    disabled: disabled(path),
                    onChange: ($event) => toggle(path)
                  }, null, 40, _hoisted_25)
                ]);
              }), 128))
            ])) : createCommentVNode("", true)
          ], 64)) : createCommentVNode("", true),
          renderSlot(_ctx.$slots, "notice")
        ])),
        createElementVNode("footer", null, [
          renderSlot(_ctx.$slots, "footer")
        ])
      ], 8, _hoisted_1);
    };
  }
};
export {
  _sfc_main as default
};
