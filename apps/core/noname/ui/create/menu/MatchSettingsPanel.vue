<template>
	<section class="panel ds-editor" :aria-label="title">
		<header>
			<h2>{{ title }}</h2>
			<slot name="status" />
		</header>
		<section class="tabs" role="navigation" aria-label="对局设置分类">
			<button v-for="name in ['模式', '武将', '卡牌']" :key="name" :aria-pressed="tab === name" :class="{ active: tab === name }" @click="tab = name">{{ name }}</button>
		</section>
		<main :key="tab">
			<template v-if="tab === '模式'">
				<h3 v-if="!local">八人国战</h3>
				<label v-if="local && fields.player_number" class="line" data-setting-path="player_number"
					>对局人数
					<select :value="read('player_number')" :disabled="disabled('player_number')" @change="write('player_number', $event.target.value)">
						<option v-for="(label, value) in fields.player_number.items" :key="value" :value="value">{{ label }}</option>
					</select>
				</label>
				<label class="line" data-setting-path="choice_num"
					>候选武将数
					<select :value="read('choice_num')" :disabled="disabled('choice_num')" @change="write('choice_num', $event.target.value)">
						<option v-for="n in fields.choice_num.values" :key="n" :value="n">{{ fields.choice_num.items?.[n] ?? n }}</option>
					</select>
				</label>
				<label class="line">启用手气卡<input type="checkbox" role="switch" :checked="read('change_card')" :disabled="disabled('change_card')" @change="toggle('change_card')" /></label>
				<label v-if="fields.observe?.writable" class="line" data-setting-path="observe">允许旁观<input type="checkbox" role="switch" :checked="read('observe')" :disabled="disabled('observe')" @change="toggle('observe')" /></label>
			</template>
			<template v-if="tab === '武将'">
				<slot name="roster" />
				<section v-for="group in groups" :key="group.title" :aria-label="group.title">
					<h3>{{ group.title }}</h3>
					<section class="choices" :class="{ 'local-special-choices': local && group.title === '特殊规则' }">
						<button v-for="path in group.paths" :key="path" role="switch" :data-setting-path="path" :disabled="disabled(path)" :aria-checked="!!read(path) && !locked(path)" @click="toggle(path)">
							{{ path.endsWith(".commanders") ? "启用统领" : fields[path].label }}
						</button>
					</section>
					<small v-if="group.title === '势力'">{{ locked(jin) ? "晋需要选择汉晋应变并启用应变。" : "超过四个势力时，每局随机保留四个。" }}</small>
				</section>
			</template>
			<template v-if="tab === '卡牌'">
				<slot name="cards" />
				<section class="decks">
					<button v-for="[id, label, desc, image] in decks" :key="id" class="deck" :aria-label="label" :aria-description="desc" :aria-pressed="mode === id" :disabled="disabled('guozhan_mode')" @click="write('guozhan_mode', id)">
						<img alt="" :src="lib.assetURL + 'image/card/' + image + '.png'" />
						<b>{{ label }}</b
						><small>{{ desc }}</small
						><span></span>
					</button>
				</section>
				<small v-if="!decks.some(([id]) => mode === id)">当前使用其他牌堆，选择后切换。</small>
				<label v-if="mode === 'hanjin'" class="line">启用应变<input type="checkbox" role="switch" :checked="read(adaptation)" :disabled="disabled(adaptation)" @change="toggle(adaptation)" /></label>
				<details v-if="isHanjinDeck(mode) && equipment.length">
					<summary>君主装备</summary>
					<label v-for="path in equipment" :key="path" class="line"
						>禁用{{ fields[path].label }}
						<input type="checkbox" role="switch" :checked="read(path)" :disabled="disabled(path)" @change="toggle(path)" />
					</label>
				</details>
			</template>
			<slot name="notice" />
		</main>
		<footer><slot name="footer" /></footer>
	</section>
</template>

<script setup>
import { computed } from "vue";
import { lib } from "noname";
import { rosterFactions, rosterExpansionSwitches, canEnableJin } from "../../../../mode/guozhan/src/pool.js";
import { isHanjinDeck } from "../../../../mode/guozhan/src/info/hanjinPile.js";

const props = defineProps({
	title: String,
	fields: Object,
	read: Function,
	write: Function,
	readonly: Function,
	local: Boolean,
});
const tab = defineModel("tab", { default: "模式" });
const decks = [
	["normal", "原版", "经典势备牌堆", "sha"],
	["hanjin_shibei", "汉晋势备", "保留合纵，不启用应变", "zhuge"],
	["hanjin", "汉晋应变", "支持应变与晋势力", "tongque"],
];
const jin = "guozhanPool.factions.jin";
const adaptation = "guozhanPool.hanjinAdaptation";
const groups = computed(() =>
	[
		{ title: "势力", paths: rosterFactions.map(id => "guozhanPool.factions." + id) },
		{ title: "分包", paths: rosterExpansionSwitches.map(([, id]) => "guozhanPool.packs." + id) },
		{ title: "特殊规则", paths: ["jun", "wild", "jilinqianyi", "commanders"].map(id => "guozhanPool." + id) },
	].map(group => ({ ...group, paths: group.paths.filter(path => props.fields[path] && (props.local || path !== "guozhanPool.jilinqianyi")) }))
);
const equipment = computed(() => Object.keys(props.fields).filter(key => key.startsWith("guozhanPool.hanjinLordDisabled.")));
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
</script>
