import { ref, shallowRef, openBlock, createElementBlock, withModifiers, normalizeStyle, createElementVNode, createBlock, withCtx, createCommentVNode } from "vue";
import "../../../noname.js";
import _sfc_main$1 from "../../ui/create/menu/MatchSettingsPanel.vue.js";
import { readLocalMatchSetting, saveLocalMatchSetting, localMatchFields } from "../../ui/create/menu/localMatchSettings.js";
/* empty css                        */
import { lib } from "../../library/index.js";
const _hoisted_1 = { class: "frame" };
const _sfc_main = {
  __name: "LocalMatchSettings",
  emits: ["change", "browse"],
  setup(__props, { expose: __expose, emit: __emit }) {
    const emit = __emit;
    const dialog = ref();
    const tab = ref("模式");
    const fields = shallowRef();
    const values = shallowRef({});
    const background = 'url("' + new URL(lib.assetURL + "image/background/zhulin_bg.jpg", document.baseURI).href + '")';
    function refresh() {
      const paths = ["guozhanPool", ...Object.keys(fields.value)];
      values.value = Object.fromEntries(paths.map((path) => [path, readLocalMatchSetting(path)]));
    }
    function read(path) {
      return values.value[path];
    }
    function write(path, value) {
      if (Object.is(read(path), value)) return;
      saveLocalMatchSetting(path, value);
      refresh();
      emit("change");
    }
    function open(initial = "模式") {
      fields.value = localMatchFields();
      tab.value = initial;
      refresh();
      dialog.value?.showModal();
    }
    function browse(page) {
      dialog.value?.close();
      emit("browse", page);
    }
    __expose({ open });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("dialog", {
        ref_key: "dialog",
        ref: dialog,
        class: "ds-room local-match-settings",
        "aria-label": "对局设置",
        style: normalizeStyle({ "--bamboo": background }),
        onTouchstart: _cache[4] || (_cache[4] = withModifiers(() => {
        }, ["stop"])),
        onTouchmove: _cache[5] || (_cache[5] = withModifiers(() => {
        }, ["stop"])),
        onTouchend: _cache[6] || (_cache[6] = withModifiers(() => {
        }, ["stop"])),
        onWheel: _cache[7] || (_cache[7] = withModifiers(() => {
        }, ["stop"])),
        onKeydown: _cache[8] || (_cache[8] = withModifiers(() => {
        }, ["stop"])),
        onClick: _cache[9] || (_cache[9] = withModifiers(() => {
        }, ["stop"]))
      }, [
        createElementVNode("section", _hoisted_1, [
          fields.value ? (openBlock(), createBlock(_sfc_main$1, {
            key: 0,
            tab: tab.value,
            "onUpdate:tab": _cache[3] || (_cache[3] = ($event) => tab.value = $event),
            title: "对局设置",
            fields: fields.value,
            read,
            write,
            local: ""
          }, {
            status: withCtx(() => [..._cache[10] || (_cache[10] = [
              createElementVNode("small", null, "单机国战", -1)
            ])]),
            roster: withCtx(() => [
              createElementVNode("button", {
                class: "settings-browse",
                onClick: _cache[0] || (_cache[0] = ($event) => browse("roster"))
              }, "浏览武将")
            ]),
            cards: withCtx(() => [
              createElementVNode("button", {
                class: "settings-browse",
                onClick: _cache[1] || (_cache[1] = ($event) => browse("cards"))
              }, "浏览牌面")
            ]),
            footer: withCtx(() => [
              _cache[11] || (_cache[11] = createElementVNode("small", null, "自动保存 · 下局生效", -1)),
              createElementVNode("button", {
                class: "primary",
                onClick: _cache[2] || (_cache[2] = ($event) => dialog.value?.close())
              }, "完成")
            ]),
            _: 1
          }, 8, ["tab", "fields"])) : createCommentVNode("", true)
        ])
      ], 36);
    };
  }
};
export {
  _sfc_main as default
};
