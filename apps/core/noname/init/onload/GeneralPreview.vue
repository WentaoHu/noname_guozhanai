<template>
  <iframe class="general-preview" ref="frame" title="本机玩家双将预览" tabindex="-1"
    sandbox="allow-same-origin" :srcdoc="previewDocument" @load="mountPreview"></iframe>

  <Teleport v-if="preview" :to="preview.head">
    <link v-for="[type, path] in stylesheets" :key="type" rel="stylesheet" :href="asset(path)" />
    <component :is="'style'">{{ appearance }}</component>
  </Teleport>
  <Teleport v-if="preview" :to="preview.body">
    <div id="window" :data-player_border="lib.config.player_border" :data-radius_size="lib.config.radius_size">
      <div id="arena" :class="arenaClasses" :data-player_height="lib.config.player_height || 'default'"
        :data-player_height_nova="lib.config.player_height_nova || 'default'">
        <div ref="player" class="player fullskin2" data-position="0" :style="{ scale }">
          <div class="avatar" :style="portrait('guanyu')"></div>
          <div class="avatar2" :style="portrait('zhangfei')"></div>
          <div class="framebg"></div>
          <div class="name" data-nature="wood" :style="nameStyle">关羽</div>
          <div class="name name2" data-nature="wood" :style="nameStyle">张飞</div>
          <div class="hp" data-condition="high"><div></div><div></div><div></div><div class="lost"></div></div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watchEffect } from "vue";
import { lib, ui } from "noname";

const props = defineProps<{ layout: string; values: Record<string, string | number | boolean> }>();
const frame = ref<HTMLIFrameElement>();
const player = ref<HTMLElement>();
const preview = shallowRef<Document>();
const scale = ref(1);

// 独立文档可复用实战的 #window / #arena 选择器，并避免与牌桌的 ID 和样式互相影响。
const previewDocument = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
  :root { color-scheme: dark; }
  html, body { margin: 0; overflow: hidden; background: transparent !important; }
  #window #arena {
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
  }
  #window #arena > .player[data-position="0"] {
    position: relative !important;
    inset: auto !important;
    transition: none;
  }
  #window #arena.mobile > .player[data-position="0"] { width: 120px !important; }
</style><body></body></html>`;

function mountPreview() {
  preview.value = frame.value?.contentDocument ?? undefined;
}

const asset = (path: string) => new URL(lib.assetURL + path, document.baseURI).href;
const portrait = (id: string) => ({
  backgroundImage: `url("${asset("image/guozhan/character/gz_" + id + ".jpg")}")`,
  backgroundPositionX: "center",
  backgroundSize: "cover",
});
const mobile = computed(() => props.layout === "mobile" || props.layout === "long");
const long = computed(() => props.layout === "long" || props.layout === "long2");
const phone = computed(() => lib.config.phonelayout && (mobile.value || long.value || props.layout === "nova"));
const arenaClasses = computed(() => ({
  mobile: mobile.value,
  long: long.value,
  phone: phone.value,
  oblongcard: lib.config.cardshape === "oblong" && props.layout !== "newlayout",
  slim_player: lib.config.player_border !== "wide" || long.value,
  uslim_player: lib.config.player_border === "slim",
  mslim_player: lib.config.player_border === "narrow",
  lslim_player: lib.config.player_border === "normal" && long.value,
}));

const stylesheets = computed(() => {
  const sheets = [
    ["base", "layout/default/layout.css"],
    ["layout", `layout/${props.layout}/layout.css`],
    ["theme", `theme/${lib.config.theme}/style.css`],
    ["hp", `theme/style/hp/${props.values.hp_style}.css`],
  ];
  if (phone.value) sheets.push(["phone", "layout/default/phone.css"]);
  return sheets;
});
const nameStyle = computed(() => ({ fontFamily: `${props.values.name_font || "xinwei"}, xinwei` }));
const appearance = computed(() => {
  const sheets: (HTMLStyleElement | undefined)[] = [ui.css.fontsheet];
  if (props.values.player_style !== "default") sheets.push(ui.css.player_stylesheet);
  if (props.values.border_style !== "default" && props.values.border_style !== "auto") sheets.push(ui.css.border_stylesheet);
  if (props.values.hp_style === "custom") {
    sheets.push(ui.css.hp_stylesheet1, ui.css.hp_stylesheet2, ui.css.hp_stylesheet3, ui.css.hp_stylesheet4);
  }
  return sheets.flatMap(sheet => Array.from(sheet?.sheet?.cssRules ?? [], rule => rule.cssText)).join("\n");
});

watchEffect(onCleanup => {
  const viewport = frame.value;
  const card = player.value;
  if (!viewport || !card) return;
  const observer = new ResizeObserver(() => {
    if (!card.offsetWidth || !card.offsetHeight) return;
    scale.value = Math.min(1, (viewport.clientWidth - 12) / card.offsetWidth, (viewport.clientHeight - 10) / card.offsetHeight);
  });
  observer.observe(viewport);
  observer.observe(card);
  onCleanup(() => observer.disconnect());
});
</script>

<style scoped>
.general-preview {
  position: relative;
  flex: none;
  width: 43%;
  height: 100%;
  border: 0;
  color-scheme: dark;
  pointer-events: none;
}
</style>
