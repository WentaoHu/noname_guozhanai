<template>
	<MatchSettingsPanel title="房间设置" :fields="fields" :read="read" :write="draft.set" :readonly="() => !state.canEdit || state.saving">
		<template #status>
			<small>{{ state.canEdit ? "管理员编辑中 · 暂停开局" : "只读" }}{{ !room.confirmed ? " · 等待确认" : "" }}</small>
		</template>
		<template #notice>
			<p v-if="overrides.length">本局临时覆盖 · {{ overrides.join("、") }}</p>
		</template>
		<template #footer>
			<small role="status">{{ message }}</small>
			<button :disabled="state.saving || holding" @click="editor.close()">{{ dirty ? "放弃修改" : "返回房间" }}</button>
			<button v-if="state.canEdit" class="primary" :disabled="state.saving || !dirty || state.conflicted" @click="save">{{ room.confirmed ? "保存设置" : "保存并确认" }}</button>
			<button v-else-if="room.canManage && ['playing', 'over'].includes(room.phase) && !room.holdGeneration" :disabled="holding" @click="hold">下局先设置</button>
		</template>
	</MatchSettingsPanel>
</template>
<script setup>
import { computed, ref, shallowRef, onBeforeUnmount } from "vue";
import MatchSettingsPanel from "./MatchSettingsPanel.vue";
const props = defineProps(["editor", "room", "act"]);
const { draft, fields } = props.editor;
const holding = ref(false);
const state = shallowRef(draft.state());
onBeforeUnmount(draft.subscribe(() => (state.value = draft.state())));
const dirty = computed(() => state.value.changedPaths.length > 0);
function read(path) {
	// The service draft is deliberately non-reactive. Re-read only on its notifications.
	return state.value.canEdit ? draft.get(path) : path.split(".").reduce((v, k) => v?.[k], props.room.effective);
}
const overrides = computed(() => props.room.temporaryPaths.map(path => fields[path]?.label).filter(Boolean));
const errors = {
	APPLY_FAILED: "配置应用失败",
	FORBIDDEN: "编辑权限已丢失",
	NO_PAIRS: "当前将池无法为八席配将",
	REVISION_CONFLICT: "设置已变更，请重新打开",
	TRANSPORT_FAILED: "未收到保存结果，可以重试",
	WRITE_FAILED: "保存失败，可以重试",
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
</script>
