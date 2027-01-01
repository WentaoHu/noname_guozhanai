<template>
	<section class="panel ds-editor" aria-label="房间设置">
		<header>
			<h2>房间设置</h2>
			<small>{{ state.canEdit ? "管理员编辑中 · 暂停开局" : "只读" }}{{ !room.confirmed ? " · 等待确认" : "" }}</small>
		</header>
		<section class="tabs">
			<button v-for="name in ['模式', '武将', '卡牌']" :key="name" :aria-pressed="tab === name" :class="{ active: tab === name }" @click="tab = name">{{ name }}</button>
		</section>
		<main :key="tab">
			<template v-if="tab === '模式'">
				<h3>八人国战</h3>
				<label class="line" data-setting-path="choice_num"
					>候选武将数
					<select :value="read('choice_num')" :disabled="disabled('choice_num')" @change="draft.set('choice_num', $event.target.value)">
						<option v-for="n in fields.choice_num.values" :key="n">{{ n }}</option>
					</select>
				</label>
				<label class="line">启用手气卡<input type="checkbox" role="switch" :checked="read('change_card')" :disabled="disabled('change_card')" @change="toggle('change_card')" /></label>
				<label v-if="fields.observe?.writable" class="line" data-setting-path="observe">允许旁观<input type="checkbox" role="switch" :checked="read('observe')" :disabled="disabled('observe')" @change="toggle('observe')" /></label>
			</template>
			<template v-if="tab === '武将'">
				<section v-for="group in groups" :key="group.title">
					<h3>{{ group.title }}</h3>
					<section class="choices">
						<button v-for="path in group.paths" :key="path" role="switch" :data-setting-path="path" :disabled="disabled(path)" :aria-checked="!!read(path) && !locked(path)" @click="toggle(path)">
							{{ path.endsWith(".commanders") ? "启用统领" : fields[path].label }}
						</button>
					</section>
					<small v-if="group.title === '势力'">{{ locked(jin) ? "晋需要选择汉晋应变并启用应变。" : "超过四个势力时，每局随机保留四个。" }}</small>
				</section>
			</template>
			<template v-if="tab === '卡牌'">
				<section class="decks">
					<button v-for="[id, label, desc, image] in decks" :key="id" class="deck" :aria-pressed="mode === id" :disabled="disabled('guozhan_mode')" @click="draft.set('guozhan_mode', id)">
						<img alt="" :src="lib.assetURL + 'image/card/' + image + '.png'" />
						<b>{{ label }}</b
						><small>{{ desc }}</small
						><span></span>
					</button>
				</section>
				<small v-if="!decks.some(([id]) => mode === id)">当前使用其他牌堆，选择后切换。</small>
				<label v-if="mode === 'hanjin'" class="line">启用应变<input type="checkbox" role="switch" :checked="read(adaptation)" :disabled="disabled(adaptation)" @change="toggle(adaptation)" /></label>
				<details v-if="isHanjinDeck(mode)">
					<summary>君主装备</summary>
					<label v-for="path in equipment" :key="path" class="line"
						>禁用{{ fields[path].label }}
						<input type="checkbox" role="switch" :checked="read(path)" :disabled="disabled(path)" @change="toggle(path)" />
					</label>
				</details>
			</template>
			<p v-if="overrides.length">本局临时覆盖 · {{ overrides.join("、") }}</p>
		</main>
		<footer>
			<small role="status">{{ message }}</small>
			<button :disabled="state.saving || holding" @click="editor.close()">{{ dirty ? "放弃修改" : "返回房间" }}</button>
			<button v-if="state.canEdit" class="primary" :disabled="state.saving || !dirty || state.conflicted" @click="save">{{ room.confirmed ? "保存设置" : "保存并确认" }}</button>
			<button v-else-if="room.canManage && ['playing', 'over'].includes(room.phase) && !room.holdGeneration" :disabled="holding" @click="hold">下局先设置</button>
		</footer>
	</section>
</template>
<script setup>
import { computed, ref, shallowRef, onBeforeUnmount } from "vue";
import { lib } from "noname";
import { rosterFactions, rosterExpansionSwitches, canEnableJin } from "../../../../mode/guozhan/src/pool.js";
import { isHanjinDeck } from "../../../../mode/guozhan/src/info/hanjinPile.js";

const props = defineProps(["editor", "room", "act"]);
const { draft, fields } = props.editor;
const tab = ref("模式"),
	holding = ref(false);
const state = shallowRef(draft.state());
onBeforeUnmount(draft.subscribe(() => (state.value = draft.state())));
const dirty = computed(() => state.value.changedPaths.length > 0);
const decks = [
	["normal", "原版", "经典势备牌堆", "sha"],
	["hanjin_shibei", "汉晋势备", "保留合纵，不启用应变", "zhuge"],
	["hanjin", "汉晋应变", "支持应变与晋势力", "tongque"],
];
const jin = "guozhanPool.factions.jin",
	adaptation = "guozhanPool.hanjinAdaptation";
const groups = [
	{ title: "势力", paths: rosterFactions.map(id => "guozhanPool.factions." + id) },
	{ title: "分包", paths: rosterExpansionSwitches.map(([, id]) => "guozhanPool.packs." + id) },
	{ title: "特殊规则", paths: ["jun", "wild", "commanders"].map(id => "guozhanPool." + id) },
];
const equipment = Object.keys(fields).filter(key => key.startsWith("guozhanPool.hanjinLordDisabled."));
const mode = computed(() => read("guozhan_mode"));
function read(path) {
	// The service draft is deliberately non-reactive. Re-read only on its notifications.
	return state.value.canEdit ? draft.get(path) : path.split(".").reduce((v, k) => v?.[k], props.room.effective);
}
function locked(path) {
	return path === jin && !canEnableJin(read("guozhanPool"), mode.value);
}
function disabled(path) {
	return !state.value.canEdit || state.value.saving || !fields[path]?.writable || locked(path);
}
function toggle(path) {
	draft.set(path, !read(path));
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
