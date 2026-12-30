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
    <figure v-if="category === '武将'" :style="{ backgroundImage: player }">
      <img :src="portrait('guanyu')" alt="" />
      <span class="frame" :style="{ backgroundImage: frame }"></span>
      <strong :style="{ fontFamily: String(values.name_font) + ', xinwei' }">关羽</strong>
      <span class="hp" data-condition="high"><div></div><div></div><div></div><div class="lost"></div></span>
    </figure>
    <section v-if="category !== '手牌'" class="seats" aria-label="座位和手牌布局">
      <img v-for="[id, name] in heroes" :key="id" :src="portrait(id)" :alt="name" />
      <span class="mini-hand"><i v-for="n in 4" :key="n" class="card"></i></span>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { lib, ui } from "noname";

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
// 使用引擎已加载的装饰样式，包括自定义图，避免给预览创建真实玩家节点。
function decoration(sheet: HTMLStyleElement | undefined) {
  if (!sheet?.sheet) return "";
  for (const rule of sheet.sheet.cssRules) {
    if (rule instanceof CSSStyleRule && rule.style.backgroundImage) return rule.style.backgroundImage;
  }
  return "";
}
const player = computed(() => props.values.player_style === "default" ? "" : decoration(ui.css.player_stylesheet));
const frame = computed(() => {
  const border = props.values.border_style;
  if (border === "default" || border === "auto") return "";
  if (border === "custom") return decoration(ui.css.border_stylesheet);
  const name = String(border).replace(/^dragon_/, "");
  return art("theme/style/player/" + name + (layout.value === "long" ? "3" : "1") + ".png");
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
figure { flex: none; margin: 0 0 0 4%; position: relative; height: 78%; aspect-ratio: 0.72; border-radius: 8px; padding: 5px; background: #171512; }
figure img { width: 100%; height: 87%; border-radius: 5px; object-fit: cover; object-position: center top; }
.frame { position: absolute; inset: 0; background-size: 100% 100%; }
strong { position: absolute; left: 6px; bottom: 17%; writing-mode: vertical-rl; font-size: clamp(18px, 6dvh, 25px); text-shadow: 0 1px 4px #000, 0 0 6px #000; }
figure .hp { position: absolute; display: flex; inset: auto 0 3px; justify-content: center; gap: 5px; width: 100%; height: 13%; }
figure .hp > div { position: relative; inset: auto; width: 14px; height: 14px; margin: 0; }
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
  figure { height: 69%; }
  figure .hp { gap: 3px; bottom: 1px; }
  figure .hp > div { width: 11px; height: 11px; }
}
</style>
