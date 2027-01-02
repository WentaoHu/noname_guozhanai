import { defineComponent, computed, openBlock, createElementBlock, createElementVNode, normalizeStyle, unref, createCommentVNode } from "vue";
import "../../../noname.js";
import { previewPortraits } from "./previewPortraits.js";
import { ui } from "../../ui/index.js";
import { lib } from "../../library/index.js";
const _hoisted_1 = { class: "general-preview" };
const _hoisted_2 = ["data-card-layout"];
const _hoisted_3 = { class: "portraits" };
const _hoisted_4 = ["src"];
const _hoisted_5 = ["src"];
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "GeneralPreview",
  props: {
    layout: {},
    values: {}
  },
  setup(__props) {
    const props = __props;
    function backgroundImage(sheet) {
      for (const rule of sheet?.sheet?.cssRules ?? []) {
        if (rule instanceof CSSStyleRule && rule.style.backgroundImage) return rule.style.backgroundImage;
      }
      return "";
    }
    const frame = computed(() => {
      const style = String(props.values.border_style);
      if (style === "default" || style === "auto") return "";
      if (style === "custom") return backgroundImage(ui.css.border_stylesheet);
      const variant = props.layout === "long2" ? 3 : 1;
      return `url("${lib.assetURL}theme/style/player/${style.replace(/^dragon_/, "")}${variant}.png")`;
    });
    const appearance = computed(() => {
      const compact = props.layout === "mobile" || props.layout === "long";
      const heights = {
        newlayout: 180,
        mobile: lib.config.cardshape === "oblong" ? 140 : 120,
        long: lib.config.cardshape === "oblong" ? 140 : 120,
        long2: { short: 180, default: 200, long: 220 }[lib.config.player_height || "default"] ?? 200,
        nova: { short: 180, default: 196, long: 210 }[lib.config.player_height_nova || "default"] ?? 196
      };
      const tall = props.layout === "long2";
      const width = compact || tall ? 120 : 150;
      const radius = { off: 0, reduce: 4, default: 8, increase: 16 }[lib.config.radius_size || "default"] ?? 8;
      const inset = { slim: 3, narrow: 5, normal: 7, wide: 10 }[lib.config.player_border] ?? 7;
      return {
        "--card-width": width,
        "--card-height": heights[props.layout] ?? heights.newlayout,
        "--portrait-inset": compact ? "0px" : `${inset}px`,
        borderRadius: `${radius}px`,
        fontFamily: `${props.values.name_font || "xinwei"}, xinwei`,
        backgroundImage: props.values.player_style === "default" ? "" : backgroundImage(ui.css.player_stylesheet)
      };
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("div", _hoisted_1, [
        createElementVNode("div", {
          class: "general-card",
          "data-card-layout": __props.layout,
          style: normalizeStyle(appearance.value),
          role: "img",
          "aria-label": "本机双将：关羽、张飞"
        }, [
          createElementVNode("div", _hoisted_3, [
            createElementVNode("img", {
              class: "main-general",
              src: unref(previewPortraits).guanyu,
              alt: ""
            }, null, 8, _hoisted_4),
            createElementVNode("img", {
              class: "deputy-general",
              src: unref(previewPortraits).zhangfei,
              alt: ""
            }, null, 8, _hoisted_5)
          ]),
          _cache[0] || (_cache[0] = createElementVNode("span", { class: "main-name" }, "关羽", -1)),
          _cache[1] || (_cache[1] = createElementVNode("span", { class: "deputy-name" }, "张飞", -1)),
          _cache[2] || (_cache[2] = createElementVNode("div", {
            class: "hp",
            "data-condition": "high"
          }, [
            createElementVNode("div"),
            createElementVNode("div"),
            createElementVNode("div"),
            createElementVNode("div", { class: "lost" })
          ], -1)),
          frame.value ? (openBlock(), createElementBlock("div", {
            key: 0,
            class: "preview-frame",
            style: normalizeStyle({ backgroundImage: frame.value })
          }, null, 4)) : createCommentVNode("", true)
        ], 12, _hoisted_2)
      ]);
    };
  }
});
export {
  _sfc_main as default
};
