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
    <section v-if="category !== '手牌'" class="seats" aria-label="八人局座位和手牌布局">
      <img v-for="(seat, index) in opponents" :key="seat.id" :src="previewPortraits[seat.id]" :alt="seat.name"
        class="mini-seat" :data-seat="index + 1" :style="seat.position" />
      <span class="mini-seat mini-self" data-seat="0" role="img" aria-label="本机座位">
        <img :src="previewPortraits.guanyu" alt="关羽" />
        <img :src="previewPortraits.zhangfei" alt="张飞" />
      </span>
      <span class="mini-hand" aria-hidden="true">
        <span v-for="group in 2" :key="group"><i v-for="n in 2" :key="n" class="card"></i></span>
      </span>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { lib, ui } from "noname";
import GeneralPreview from "./GeneralPreview.vue";
import { previewPortraits } from "./previewPortraits";

const props = defineProps<{ category: "手牌" | "武将" | "背景"; values: Record<string, string | number | boolean> }>();
const hand = [["sha", "杀", "7♠"], ["shan", "闪", "2♦"], ["tao", "桃", "6♥"]];
// 座次和实战一样从本机右下家逆时针排列。宽屏和手杀横屏沿上方展开。
const seatGenerals = [
  ["zhaoyun", "赵云"], ["zhouyu", "周瑜"], ["sunquan", "孙权"], ["caocao", "曹操"],
  ["simayi", "司马懿"], ["liubei", "刘备"], ["huanggai", "黄盖"],
] as const;
const opponents = seatGenerals.map(([id, name], index) => ({
  id,
  name,
  position: {
    "--side-x": [1, 1, .75, .5, .25, 0, 0][index],
    "--side-y": [.62, .25, .05, .05, .05, .25, .62][index],
    "--arc-x": (6 - index) / 6,
    "--arc-y": [.26, .13, .05, .05, .05, .13, .26][index],
  },
}));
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
.seats {
  --seat-width: min(17%, 34px);
  position: relative;
  height: 100%;
  margin-inline: 3%;
}
.mini-seat {
  --x: var(--side-x);
  --y: var(--side-y);
  position: absolute;
  left: calc((100% - var(--seat-width)) * var(--x));
  top: calc(100% * var(--y));
  transform: translateY(calc(-100% * var(--y)));
  box-sizing: border-box;
  width: var(--seat-width);
  aspect-ratio: 4 / 5;
  object-fit: cover;
  object-position: top;
  border: 1px solid #dcc48c;
  border-radius: 4px;
}
@media (orientation: landscape) {
  [data-layout="long"] .seats, [data-layout="long2"] .seats {
    --seat-width: min(13%, 32px);
  }
  [data-layout="long"] .mini-seat:not(.mini-self), [data-layout="long2"] .mini-seat:not(.mini-self) {
    --x: var(--arc-x);
    --y: var(--arc-y);
  }
}
.mini-self {
  --x: 0;
  --y: .95;
  display: flex;
  overflow: hidden;
}
.mini-self > img { width: 50%; height: 100%; object-fit: cover; object-position: top; }
[data-layout="newlayout"] .mini-self { --x: .5; }
[data-layout="long2"] .mini-self { flex-direction: column; }
[data-layout="long2"] .mini-self > img { width: 100%; height: 50%; }
.mini-hand {
  position: absolute;
  display: flex;
  justify-content: center;
  gap: 2px;
  inset: auto 0 4% calc(var(--seat-width) + 4px);
  height: min(20%, 30px);
}
.mini-hand > span { display: flex; flex: 1; min-width: 0; justify-content: center; }
.mini-hand .card { flex: 0 1 20px; margin: 0 1px; width: 20px; min-width: 8px; height: 100%; }
[data-layout="newlayout"] .mini-hand { inset-inline: 0; justify-content: space-around; gap: var(--seat-width); }
@media (max-height: 540px) {
  .display-preview { height: min(44dvh, 185px); }
  .display-preview .hand .card { width: min(21%, 32dvh); }
  .hand .name, .hand .info { font-size: 12px; }
  .hand .background { font-size: 22px; }
}
</style>
