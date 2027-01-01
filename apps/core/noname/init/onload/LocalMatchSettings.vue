<template>
	<dialog ref="dialog" class="ds-room local-match-settings" aria-label="对局设置" :style="{ '--bamboo': background }" @touchstart.stop @touchmove.stop @touchend.stop @wheel.stop @keydown.stop @click.stop>
		<section class="frame">
			<MatchSettingsPanel v-if="fields" v-model:tab="tab" title="对局设置" :fields="fields" :read="read" :write="write" local>
				<template #status><small>单机国战</small></template>
				<template #roster><button class="settings-browse" @click="browse('roster')">浏览武将</button></template>
				<template #cards><button class="settings-browse" @click="browse('cards')">浏览牌面</button></template>
				<template #footer>
					<small>自动保存 · 下局生效</small>
					<button class="primary" @click="dialog?.close()">完成</button>
				</template>
			</MatchSettingsPanel>
		</section>
	</dialog>
</template>

<script setup>
import { ref, shallowRef } from "vue";
import { lib } from "noname";
import MatchSettingsPanel from "../../ui/create/menu/MatchSettingsPanel.vue";
import { localMatchFields, readLocalMatchSetting, saveLocalMatchSetting } from "../../ui/create/menu/localMatchSettings.js";

const emit = defineEmits(["change", "browse"]);
const dialog = ref();
const tab = ref("模式");
const fields = shallowRef();
const values = shallowRef({});
const background = 'url("' + new URL(lib.assetURL + "image/background/zhulin_bg.jpg", document.baseURI).href + '")';

function refresh() {
	const paths = ["guozhanPool", ...Object.keys(fields.value)];
	values.value = Object.fromEntries(paths.map(path => [path, readLocalMatchSetting(path)]));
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
defineExpose({ open });
</script>

<style>
.local-match-settings .settings-browse {
	display: block;
	margin: 10px 0 0 auto;
	color: var(--gold);
}
.local-match-settings .panel footer {
	flex-wrap: nowrap;
}
.local-match-settings .panel footer small {
	width: auto;
	text-align: start;
}
.local-match-settings .panel footer button {
	flex: 0 0 auto;
	min-width: 88px;
}
</style>
