<template>
  <label v-for="{ key, config, mode } in rows" :key="key">
    {{ config.name }}
    <span v-if="key.startsWith('volumn_')">
      <input type="range" min="0" max="8" :value="values[key]" @input="save(key, Number(($event.target as HTMLInputElement).value), mode)" />
      <output>{{ values[key] }}</output>
    </span>
    <select v-else-if="config.item" :value="values[key]" @change="save(key, ($event.target as HTMLSelectElement).value, mode)">
      <option v-for="(name, value) in config.item" :key="value" :value="value">{{ name }}</option>
    </select>
    <input v-else type="checkbox" role="switch" :checked="values[key]" @change="save(key, ($event.target as HTMLInputElement).checked, mode)" />
  </label>
</template>

<script setup lang="ts">
import { reactive } from "vue";
import { game, lib } from "noname";

const props = defineProps<{ fields: string[] }>();
const { general, view, audio } = lib.configMenu;
const rules = lib.mode.guozhan.config;
const values = reactive<Record<string, string | boolean | number>>({});
const rows = props.fields.map(key => {
  const mode = key in rules;
  const config = mode ? rules[key] : general.config[key] ?? view.config[key] ?? audio.config[key];
  const saved = mode ? lib.config.mode_config.guozhan : lib.config;
  values[key] = saved?.[key] ?? config.init;
  return { key, config, mode };
});

function save(key: string, value: string | boolean | number, mode: boolean) {
  values[key] = value;
  if (key.startsWith("volumn_")) game.setGameVolume(key, Number(value));
  else game.saveConfig(key, value, mode ? "guozhan" : false);
}
</script>

<style scoped>
span { display: flex; align-items: center; gap: 8px; }
input { accent-color: #dcb476; cursor: pointer; }
input[type=checkbox] { width: 22px; height: 22px; }
input[type=range] { width: min(42vw, 165px); min-height: 36px; }
output { min-width: 1em; }
</style>
