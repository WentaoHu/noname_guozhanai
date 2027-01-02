<template>
  <section class="display-preview" :aria-label="category + '预览'" :data-layout="layout">
    <span class="scenery" :style="{ backgroundImage: backdrop, filter: blur ? 'blur(4px)' : '' }"></span>
    <section v-if="category === '手牌'" class="hand" :class="{ oblong: values.cardshape === 'oblong' }">
      <div v-for="[id, name, suit] in hand" :key="id" class="card" :class="{ fullskin: !values.hide_card_image }">
        <div v-if="!values.hide_card_image" class="image" :style="{ backgroundImage: art('image/card/' + id + '.png') }"></div>
        <div v-else class="background" :style="{ fontFamily: String(values.cardtext_font) }">{{ name }}</div>
        <div v-if="!values.hide_card_image" class="name">{{ name }}</div>
        <div class="info" :class="{ red: id !== 'sha' }">{{ suit }}</div>
      </div>
      <div class="card infohidden"></div>
    </section>
    <GeneralPreview v-if="category === '武将'" :layout="String(layout)" :values="values" />
    <section v-if="category !== '手牌'" class="seats" aria-label="座位和手牌布局">
      <img v-for="[id, name] in heroes" :key="id" :src="portrait(id)" :alt="name" />
      <span class="mini-hand"><i v-for="n in 4" :key="n" class="card"></i></span>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { lib, ui } from "noname";
import GeneralPreview from "./GeneralPreview.vue";

const props = defineProps<{ category: "手牌" | "武将" | "背景"; values: Record<string, string | number | boolean> }>();
const hand = [["sha", "杀", "7♠"], ["shan", "闪", "2♦"], ["tao", "桃", "6♥"]];
const heroes = [["guanyu", "关羽"], ["zhaoyun", "赵云"], ["liubei", "刘备"], ["zhangfei", "张飞"]];
const portrait = (id: string) => lib.assetURL + "image/guozhan/character/gz_" + id + ".jpg";
const art = (path: string) => `url("${lib.assetURL}${path}")`;
const layout = computed(() => props.values.layout || lib.config.layout);
const blur = computed(() => props.values.image_background_blur ?? lib.config.image_background_blur);
const backdrop = computed(() => {
  const bg = String(props.values.image_background ?? lib.config.image_background);
  if (!bg || bg === "default") return "";
  return bg.startsWith("custom_") ? ui.background.style.backgroundImage : art("image/background/" + bg + ".jpg");
});
</script>

<style scoped>
.display-preview {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  overflow: hidden;
  height: clamp(146px, 23dvh, 215px);
  margin-block: 8px;
  background: #333;
  border: 1px solid #9c845c;
  border-radius: 9px;
  pointer-events: none;
}
.scenery { position: absolute; inset: -5px; background: center / cover; }
.hand { position: relative; display: flex; align-items: center; justify-content: center; height: 100%; gap: 3%; }
.display-preview .hand .card {
  flex: none;
  width: min(21%, 98px, 14dvh);
  height: auto !important;
  aspect-ratio: 1;
  margin: 0;
  border-radius: 6px;
  overflow: hidden;
}
.hand.oblong .card { aspect-ratio: 3/4; }
.hand .image { background: center / contain no-repeat; }
.hand .name { left: 5%; top: 6%; font-size: 18px; }
.hand .info { top: 3%; right: 6%; font: bold 15px/1.4 serif; }
.hand .red { color: #a1190e; }
.hand .background { inset: 0; display: grid; place-items: center; font-size: 38px; }
.hand, .seats { flex: 1; min-width: 0; }
.seats { position: relative; height: 100%; margin-inline: 3%; }
.seats img { position: absolute; height: 28%; aspect-ratio: 0.78; object-fit: cover; object-position: top; border: 1px solid #dcc48c; border-radius: 4px; }
.seats img:first-child { left: 5%; bottom: 5%; }
[data-layout="newlayout"] .seats img:first-child { left: 50%; bottom: 3%; transform: translateX(-50%); }
.seats img:nth-child(2) { left: 5%; top: 15%; }
.seats img:nth-child(3) { right: 5%; top: 15%; }
.seats img:nth-child(4) { left: 50%; top: 4%; transform: translateX(-50%); }
.mini-hand { position: absolute; display: flex; justify-content: center; inset: auto 0 4% 28%; height: 20%; }
.mini-hand .card { margin: 0 1px; height: 100%; width: auto; aspect-ratio: 0.7; min-width: 0; }
[data-layout="long"] .seats img { aspect-ratio: 0.59; }
[data-layout="long2"] .seats img { aspect-ratio: 0.59; height: 34%; }
[data-layout="nova"] .seats img:nth-child(3) { left: 5%; top: 37%; }
[data-layout="nova"] .seats img { height: 21%; }
[data-layout="mobile"] .seats img:first-child { height: 23%; aspect-ratio: 1; }
[data-layout="newlayout"] .mini-hand { inset-inline: 5%; justify-content: space-between; }
@media (max-height: 540px) {
  .display-preview { height: min(44dvh, 185px); }
  .display-preview .hand .card { width: min(21%, 32dvh); }
  .hand .name, .hand .info { font-size: 12px; }
  .hand .background { font-size: 22px; }
}
</style>
