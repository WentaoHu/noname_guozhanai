<template>
  <div class="general-preview">
    <div class="general-card" :data-card-layout="layout" :style="appearance" role="img" aria-label="本机双将：关羽、张飞">
      <div class="portraits">
        <img class="main-general" :src="previewPortraits.guanyu" alt="" />
        <img class="deputy-general" :src="previewPortraits.zhangfei" alt="" />
      </div>
      <span class="main-name">关羽</span>
      <span class="deputy-name">张飞</span>
      <div class="hp" data-condition="high"><div></div><div></div><div></div><div class="lost"></div></div>
      <div v-if="frame" class="preview-frame" :style="{ backgroundImage: frame }"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { lib, ui } from "noname";
import { previewPortraits } from "./previewPortraits";

const props = defineProps<{ layout: string; values: Record<string, string | number | boolean> }>();

function backgroundImage(sheet?: HTMLStyleElement) {
  for (const rule of sheet?.sheet?.cssRules ?? []) {
    if (rule instanceof CSSStyleRule && rule.style.backgroundImage) return rule.style.backgroundImage;
  }
  return "";
}

const frame = computed(() => {
  const style = String(props.values.border_style);
  if (style === "default" || style === "auto") return "";
  if (style === "custom") return backgroundImage(ui.css.border_stylesheet);
  const variant = props.layout === "long2" ? 3 : 1;
  return `url("${lib.assetURL}theme/style/player/${style.replace(/^dragon_/, "")}${variant}.png")`;
});

const appearance = computed(() => {
  const compact = props.layout === "mobile" || props.layout === "long";
  const heights = {
    newlayout: 180,
    mobile: lib.config.cardshape === "oblong" ? 140 : 120,
    long: lib.config.cardshape === "oblong" ? 140 : 120,
    long2: { short: 180, default: 200, long: 220 }[lib.config.player_height || "default"] ?? 200,
    nova: { short: 180, default: 196, long: 210 }[lib.config.player_height_nova || "default"] ?? 196,
  };
  const tall = props.layout === "long2";
  const width = compact || tall ? 120 : 150;
  const radius = { off: 0, reduce: 4, default: 8, increase: 16 }[lib.config.radius_size || "default"] ?? 8;
  const inset = { slim: 3, narrow: 5, normal: 7, wide: 10 }[lib.config.player_border] ?? 7;
  return {
    "--card-width": width,
    "--card-height": heights[props.layout as keyof typeof heights] ?? heights.newlayout,
    "--portrait-inset": compact ? "0px" : `${inset}px`,
    borderRadius: `${radius}px`,
    fontFamily: `${props.values.name_font || "xinwei"}, xinwei`,
    backgroundImage: props.values.player_style === "default" ? "" : backgroundImage(ui.css.player_stylesheet),
  };
});
</script>

<style scoped>
.general-preview {
  position: relative;
  flex: none;
  width: 43%;
  height: 100%;
  display: grid;
  place-items: center;
  container-type: size;
}
.general-card {
  position: relative;
  width: min(calc(100% - 10px), calc(var(--card-width) * 1px));
  width: min(calc(100% - 10px), calc((100cqh - 10px) * var(--card-width) / var(--card-height)), calc(var(--card-width) * 1px));
  aspect-ratio: var(--card-width) / var(--card-height);
  background: #27251f center / cover;
  box-shadow: 0 1px 6px #0008;
}
.portraits {
  position: absolute;
  inset: var(--portrait-inset);
  overflow: hidden;
  border-radius: inherit;
}
.portraits img {
  position: absolute;
  top: 0;
  width: 50%;
  height: 100%;
  object-fit: cover;
}
.main-general { left: 0; }
.deputy-general { right: 0; }
[data-card-layout="nova"] img { object-position: center top; }
[data-card-layout="long2"] img { width: 100%; height: 56%; object-position: center top; }
[data-card-layout="long2"] .main-general { clip-path: polygon(0 0, 100% 0, 100% 81%, 0 100%); }
[data-card-layout="long2"] .deputy-general {
  top: 44%;
  clip-path: polygon(0 21%, 100% 2%, 100% 100%, 0 100%);
}
.general-card > span {
  position: absolute;
  top: 9%;
  writing-mode: vertical-rl;
  font-size: clamp(12px, 13cqw, 20px);
  line-height: 1;
  color: white;
  text-shadow: 0 1px 2px black, 0 0 5px #528a13;
}
.main-name { left: 9%; }
.deputy-name { left: 53%; }
[data-card-layout="long2"] .deputy-name { left: auto; right: 9%; }
[data-card-layout="mobile"] .main-name, [data-card-layout="long"] .main-name { left: 4%; }
[data-card-layout="mobile"] .deputy-name, [data-card-layout="long"] .deputy-name { left: 57%; }
.general-card > .hp {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 3px;
  left: auto;
  right: 10%;
  top: auto;
  bottom: 9%;
  width: auto;
}
.general-card > .hp > div {
  width: clamp(6px, 7cqw, 10px);
  height: clamp(6px, 7cqw, 10px);
  margin: 0;
}
.preview-frame { position: absolute; inset: 0; background-size: 100% 100%; }
</style>
