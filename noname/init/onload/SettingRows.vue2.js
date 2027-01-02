import { defineComponent, reactive, openBlock, createElementBlock, Fragment, renderSlot, renderList, unref, createTextVNode, toDisplayString, createElementVNode } from "vue";
import "../../../noname.js";
import { lib } from "../../library/index.js";
import { game } from "../../game/index.js";
const _hoisted_1 = { key: 0 };
const _hoisted_2 = ["value", "onInput"];
const _hoisted_3 = ["value", "onChange"];
const _hoisted_4 = ["value"];
const _hoisted_5 = ["checked", "onChange"];
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "SettingRows",
  props: {
    fields: {}
  },
  setup(__props) {
    const props = __props;
    const { general, view, audio } = lib.configMenu;
    const appearance = lib.configMenu.appearence.config;
    const rules = lib.mode.guozhan.config;
    const values = reactive({});
    const rows = props.fields.map((key) => {
      const mode = key in rules;
      const config = mode ? rules[key] : general.config[key] ?? view.config[key] ?? audio.config[key] ?? appearance[key];
      const saved = mode ? lib.config.mode_config.guozhan : lib.config;
      values[key] = saved?.[key] ?? config.init;
      if (key === "animation" && lib.config.low_performance) values[key] = false;
      const options = { ...config.item };
      if (config.visualBar && values[key] !== "custom") delete options.custom;
      return { key, config, mode, options };
    });
    function save(key, value, mode) {
      values[key] = value;
      if (key === "animation" && value && lib.config.low_performance) general.config.low_performance.onclick(false);
      if (key.startsWith("volumn_")) game.setGameVolume(key, Number(value));
      else if (appearance[key]?.onclick) {
        appearance[key].onclick(value);
      } else game.saveConfig(key, value, mode ? "guozhan" : false);
    }
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock(Fragment, null, [
        renderSlot(_ctx.$slots, "default", { values }, void 0, true),
        (openBlock(true), createElementBlock(Fragment, null, renderList(unref(rows), ({ key, config, mode, options }) => {
          return openBlock(), createElementBlock("label", { key }, [
            createTextVNode(toDisplayString(config.name) + " ", 1),
            key.startsWith("volumn_") ? (openBlock(), createElementBlock("span", _hoisted_1, [
              createElementVNode("input", {
                type: "range",
                min: "0",
                max: "8",
                value: values[key],
                onInput: ($event) => save(key, Number($event.target.value), mode)
              }, null, 40, _hoisted_2),
              createElementVNode("output", null, toDisplayString(values[key]), 1)
            ])) : config.item ? (openBlock(), createElementBlock("select", {
              key: 1,
              value: values[key],
              onChange: ($event) => save(key, $event.target.value, mode)
            }, [
              (openBlock(true), createElementBlock(Fragment, null, renderList(options, (name, value) => {
                return openBlock(), createElementBlock("option", {
                  key: value,
                  value
                }, toDisplayString(name), 9, _hoisted_4);
              }), 128))
            ], 40, _hoisted_3)) : (openBlock(), createElementBlock("input", {
              key: 2,
              type: "checkbox",
              role: "switch",
              checked: values[key],
              onChange: ($event) => save(key, $event.target.checked, mode)
            }, null, 40, _hoisted_5))
          ]);
        }), 128))
      ], 64);
    };
  }
});
export {
  _sfc_main as default
};
