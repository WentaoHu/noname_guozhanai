import { defineComponent, computed, openBlock, createElementBlock, createElementVNode, normalizeStyle, normalizeClass, Fragment, renderList, toDisplayString, createCommentVNode, createBlock, unref } from "vue";
import "../../../noname.js";
import GeneralPreview from "./GeneralPreview.vue.js";
import { previewPortraits } from "./previewPortraits.js";
import { lib } from "../../library/index.js";
import { ui } from "../../ui/index.js";
const _hoisted_1 = ["aria-label", "data-layout"];
const _hoisted_2 = {
  key: 2,
  class: "name"
};
const _hoisted_3 = {
  key: 2,
  class: "seats",
  "aria-label": "八人局座位和手牌布局"
};
const _hoisted_4 = ["src", "alt", "data-seat"];
const _hoisted_5 = {
  class: "mini-seat mini-self",
  "data-seat": "0",
  role: "img",
  "aria-label": "本机座位"
};
const _hoisted_6 = ["src"];
const _hoisted_7 = ["src"];
const _hoisted_8 = {
  class: "mini-hand",
  "aria-hidden": "true"
};
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "DisplayPreview",
  props: {
    category: {},
    values: {}
  },
  setup(__props) {
    const props = __props;
    const hand = [["sha", "杀", "7♠"], ["shan", "闪", "2♦"], ["tao", "桃", "6♥"]];
    const seatGenerals = [
      ["zhaoyun", "赵云"],
      ["zhouyu", "周瑜"],
      ["sunquan", "孙权"],
      ["caocao", "曹操"],
      ["simayi", "司马懿"],
      ["liubei", "刘备"],
      ["huanggai", "黄盖"]
    ];
    const opponents = seatGenerals.map(([id, name], index) => ({
      id,
      name,
      position: {
        "--side-x": [1, 1, 0.75, 0.5, 0.25, 0, 0][index],
        "--side-y": [0.62, 0.25, 0.05, 0.05, 0.05, 0.25, 0.62][index],
        "--arc-x": (6 - index) / 6,
        "--arc-y": [0.26, 0.13, 0.05, 0.05, 0.05, 0.13, 0.26][index]
      }
    }));
    const art = (path) => `url("${lib.assetURL}${path}")`;
    const layout = computed(() => props.values.layout || lib.config.layout);
    const blur = computed(() => props.values.image_background_blur ?? lib.config.image_background_blur);
    const backdrop = computed(() => {
      const bg = String(props.values.image_background ?? lib.config.image_background);
      if (!bg || bg === "default") return "";
      return bg.startsWith("custom_") ? ui.background.style.backgroundImage : art("image/background/" + bg + ".jpg");
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("section", {
        class: "display-preview",
        "aria-label": __props.category + "预览",
        "data-layout": layout.value
      }, [
        createElementVNode("span", {
          class: "scenery",
          style: normalizeStyle({ backgroundImage: backdrop.value, filter: blur.value ? "blur(4px)" : "" })
        }, null, 4),
        __props.category === "手牌" ? (openBlock(), createElementBlock("section", {
          key: 0,
          class: normalizeClass(["hand", { oblong: __props.values.cardshape === "oblong" }])
        }, [
          (openBlock(), createElementBlock(Fragment, null, renderList(hand, ([id, name, suit]) => {
            return createElementVNode("div", {
              key: id,
              class: normalizeClass(["card", { fullskin: !__props.values.hide_card_image }])
            }, [
              !__props.values.hide_card_image ? (openBlock(), createElementBlock("div", {
                key: 0,
                class: "image",
                style: normalizeStyle({ backgroundImage: art("image/card/" + id + ".png") })
              }, null, 4)) : (openBlock(), createElementBlock("div", {
                key: 1,
                class: "background",
                style: normalizeStyle({ fontFamily: String(__props.values.cardtext_font) })
              }, toDisplayString(name), 5)),
              !__props.values.hide_card_image ? (openBlock(), createElementBlock("div", _hoisted_2, toDisplayString(name), 1)) : createCommentVNode("", true),
              createElementVNode("div", {
                class: normalizeClass(["info", { red: id !== "sha" }])
              }, toDisplayString(suit), 3)
            ], 2);
          }), 64)),
          _cache[0] || (_cache[0] = createElementVNode("div", { class: "card infohidden" }, null, -1))
        ], 2)) : createCommentVNode("", true),
        __props.category === "武将" ? (openBlock(), createBlock(GeneralPreview, {
          key: 1,
          layout: String(layout.value),
          values: __props.values
        }, null, 8, ["layout", "values"])) : createCommentVNode("", true),
        __props.category !== "手牌" ? (openBlock(), createElementBlock("section", _hoisted_3, [
          (openBlock(true), createElementBlock(Fragment, null, renderList(unref(opponents), (seat, index) => {
            return openBlock(), createElementBlock("img", {
              key: seat.id,
              src: unref(previewPortraits)[seat.id],
              alt: seat.name,
              class: "mini-seat",
              "data-seat": index + 1,
              style: normalizeStyle(seat.position)
            }, null, 12, _hoisted_4);
          }), 128)),
          createElementVNode("span", _hoisted_5, [
            createElementVNode("img", {
              src: unref(previewPortraits).guanyu,
              alt: "关羽"
            }, null, 8, _hoisted_6),
            createElementVNode("img", {
              src: unref(previewPortraits).zhangfei,
              alt: "张飞"
            }, null, 8, _hoisted_7)
          ]),
          createElementVNode("span", _hoisted_8, [
            (openBlock(), createElementBlock(Fragment, null, renderList(2, (group) => {
              return createElementVNode("span", { key: group }, [
                (openBlock(), createElementBlock(Fragment, null, renderList(2, (n) => {
                  return createElementVNode("i", {
                    key: n,
                    class: "card"
                  });
                }), 64))
              ]);
            }), 64))
          ])
        ])) : createCommentVNode("", true)
      ], 8, _hoisted_1);
    };
  }
});
export {
  _sfc_main as default
};
