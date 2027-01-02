import { ref, shallowRef, onBeforeUnmount, computed, openBlock, createBlock, unref, withCtx, createElementVNode, toDisplayString, createElementBlock, createCommentVNode } from "vue";
import _sfc_main$1 from "./MatchSettingsPanel.vue.js";
const _hoisted_1 = { key: 0 };
const _hoisted_2 = { role: "status" };
const _hoisted_3 = ["disabled"];
const _hoisted_4 = ["disabled"];
const _hoisted_5 = ["disabled"];
const _sfc_main = {
  __name: "RoomEditor",
  props: ["editor", "room", "act"],
  setup(__props) {
    const props = __props;
    const { draft, fields } = props.editor;
    const holding = ref(false);
    const state = shallowRef(draft.state());
    onBeforeUnmount(draft.subscribe(() => state.value = draft.state()));
    const dirty = computed(() => state.value.changedPaths.length > 0);
    function read(path) {
      return state.value.canEdit ? draft.get(path) : path.split(".").reduce((v, k) => v?.[k], props.room.effective);
    }
    const overrides = computed(() => props.room.temporaryPaths.map((path) => fields[path]?.label).filter(Boolean));
    const errors = {
      APPLY_FAILED: "配置应用失败",
      FORBIDDEN: "编辑权限已丢失",
      NO_PAIRS: "当前将池无法为八席配将",
      REVISION_CONFLICT: "设置已变更，请重新打开",
      TRANSPORT_FAILED: "未收到保存结果，可以重试",
      WRITE_FAILED: "保存失败，可以重试"
    };
    const message = computed(() => {
      const { saving, error } = state.value;
      if (error) return errors[error.code] || "请检查设置后重试";
      if (saving) return "正在保存并应用";
      if (props.room.revision !== props.room.appliedRevision) return "尚未生效";
      if (props.room.holdGeneration) return "下局等待确认";
      return dirty.value ? "有未保存的修改" : "";
    });
    async function save() {
      const result = await draft.commit();
      if (result.ok) await props.editor.close();
    }
    async function hold() {
      holding.value = true;
      if (await props.act("holdNext", { targetGeneration: props.room.generation + 1 })) await props.editor.close();
      holding.value = false;
    }
    return (_ctx, _cache) => {
      return openBlock(), createBlock(_sfc_main$1, {
        title: "房间设置",
        fields: unref(fields),
        read,
        write: unref(draft).set,
        readonly: () => !state.value.canEdit || state.value.saving
      }, {
        status: withCtx(() => [
          createElementVNode("small", null, toDisplayString(state.value.canEdit ? "管理员编辑中 · 暂停开局" : "只读") + toDisplayString(!__props.room.confirmed ? " · 等待确认" : ""), 1)
        ]),
        notice: withCtx(() => [
          overrides.value.length ? (openBlock(), createElementBlock("p", _hoisted_1, "本局临时覆盖 · " + toDisplayString(overrides.value.join("、")), 1)) : createCommentVNode("", true)
        ]),
        footer: withCtx(() => [
          createElementVNode("small", _hoisted_2, toDisplayString(message.value), 1),
          createElementVNode("button", {
            disabled: state.value.saving || holding.value,
            onClick: _cache[0] || (_cache[0] = ($event) => __props.editor.close())
          }, toDisplayString(dirty.value ? "放弃修改" : "返回房间"), 9, _hoisted_3),
          state.value.canEdit ? (openBlock(), createElementBlock("button", {
            key: 0,
            class: "primary",
            disabled: state.value.saving || !dirty.value || state.value.conflicted,
            onClick: save
          }, toDisplayString(__props.room.confirmed ? "保存设置" : "保存并确认"), 9, _hoisted_4)) : __props.room.canManage && ["playing", "over"].includes(__props.room.phase) && !__props.room.holdGeneration ? (openBlock(), createElementBlock("button", {
            key: 1,
            disabled: holding.value,
            onClick: hold
          }, "下局先设置", 8, _hoisted_5)) : createCommentVNode("", true)
        ]),
        _: 1
      }, 8, ["fields", "write", "readonly"]);
    };
  }
};
export {
  _sfc_main as default
};
