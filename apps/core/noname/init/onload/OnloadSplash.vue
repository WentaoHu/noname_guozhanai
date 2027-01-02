<template>
  <div
    class="hidden"
    v-for="(mode, index) in entries"
    :key="mode"
    :link="shortcuts[mode] ? null : mode"
    :class="{ 'roster-entry': mode === rosterKey, 'deck-entry': mode === deckKey, 'appearance-entry': mode === appearanceKey }"
    :index="index"
    role="button"
    tabindex="0"
    :aria-label="shortcuts[mode]?.label || get.translation(mode)"
    ref="nodeList"
  >
    <div class="splashtext">
      {{ shortcuts[mode]?.label || get.translation(mode) }}
    </div>
    <div class="avatar"></div>
    <span v-if="mode === academyKey" class="academy-badge">{{ completed ? '已学 '+completed+'/10 章' : '新手推荐' }}</span>
    <button v-if="mode === 'guozhan'" class="adjust" @keydown.stop @touchend.stop @click.stop="matchSettings?.open()">
      <span>{{ summary }}</span>调整规则
    </button>
  </div>
  <Academy v-if="entries.includes(academyKey)" ref="academy" @start="teach" />
  <GuozhanRoster v-if="entries.includes(rosterKey)" ref="roster" @settings="matchSettings?.open('武将')" />
  <GuozhanDeck v-if="entries.includes(deckKey)" ref="deck" @settings="matchSettings?.open('卡牌')" />
  <button v-if="entries.includes('guozhan')" class="home-settings" @click="settings?.open()">设置</button>
  <GuozhanSettings v-if="entries.includes('guozhan')" ref="settings" @style-change="changeStyle" @close="refreshSummary" @legacy="startLegacy" @match-settings="matchSettings?.open()" />
  <LocalMatchSettings v-if="entries.includes('guozhan')" ref="matchSettings" @change="refreshSummary"
    @browse="$event === 'roster' ? roster?.open() : deck?.open()" />
  <aside class="build-version" aria-label="游戏版本">
    <header>
      <span>当前版本</span>
      <a v-if="buildVersion" :href="commitUrl" target="_blank" rel="noopener">
        {{ buildVersion.commit.slice(0, 7) }}
      </a>
      <span v-if="versionStatus" class="build-version-status" aria-live="polite">
        {{ versionStatus }}
      </span>
    </header>
    <p v-if="buildVersion" :title="buildVersion.summary">{{ buildVersion.summary }}</p>
  </aside>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { lib, get, _status } from "noname";
import { DefaultSplash } from "./default-splash";
import { delay } from "@/util/index.js";
import Academy from "./Academy.vue";
import { progress, chapters } from "./academy.js";
import GuozhanRoster from "./GuozhanRoster.vue";
import GuozhanSettings from "./GuozhanSettings.vue";
import LocalMatchSettings from "./LocalMatchSettings.vue";
import GuozhanDeck from "./GuozhanDeck.vue";

declare const __NONAME_BUILD_VERSION__: { commit: string; summary: string } | null;

interface Props {
  handle: (mode: string) => string;
  click: (mode: string, node: HTMLElement) => void;
}

const props = defineProps<Props>();

const academyKey = "guozhan-academy";
const academy = ref<InstanceType<typeof Academy>>();
const completed = progress().done.length;
function teach(chapter: number, step: number) {
  clicked = true;
  Reflect.set(_status, "academy", { chapter, step });
  props.click("guozhan", nodeList.value[entries.indexOf("guozhan")]);
}
const rosterKey = "guozhan-roster";
const deckKey = "guozhan-deck";
const appearanceKey = "guozhan-appearance";
const shortcuts: Record<string, { label: string; cover: string }> = {
  [academyKey]: { label: "教学", cover: "" },
  [rosterKey]: { label: "将池", cover: "identity" },
  [deckKey]: { label: "牌堆", cover: "single" },
  [appearanceKey]: { label: "界面设置", cover: "versus" },
};
const entries = [...lib.config.all.mode];
if (entries.includes("guozhan")) entries.push(...Object.keys(shortcuts));
const roster = ref<InstanceType<typeof GuozhanRoster>>();
const deck = ref<InstanceType<typeof GuozhanDeck>>();
const nodeList = ref<HTMLElement[]>([]);
let clicked = false;
const settings = ref<InstanceType<typeof GuozhanSettings>>();
const matchSettings = ref<InstanceType<typeof LocalMatchSettings>>();
const summary = ref("");
function refreshSummary() {
  const config = lib.config.mode_config.guozhan || {};
  const rules = lib.mode.guozhan.config;
  const deck = config.guozhan_mode ?? rules.guozhan_mode.init;
  summary.value = (config.player_number ?? rules.player_number.init) + " 人 · " + (rules.guozhan_mode.item[deck] || deck);
}
function startLegacy() {
  if (clicked) return;
  clicked = true;
  _status.openGuozhanLegacyMenu = true;
  props.click("guozhan", nodeList.value[entries.indexOf("guozhan")]);
}
if (entries.includes("guozhan")) refreshSummary();

const buildVersion = __NONAME_BUILD_VERSION__;
const commitUrl = buildVersion && `https://github.com/WentaoHu/noname_guozhanai/commit/${buildVersion.commit}`;
const canCheckVersion = Boolean(buildVersion && import.meta.env.PROD && /^https?:$/.test(location.protocol));
const versionStatus = ref(
  !buildVersion ? "未知" : import.meta.env.DEV ? "本地开发" : canCheckVersion ? "正在检查" : "",
);

async function checkPublishedVersion() {
  try {
    const response = await fetch("https://wentaohu.github.io/noname_guozhanai/build-version.json", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error();
    const { commit } = await response.json();
    if (typeof commit !== "string" || !/^[a-f0-9]{40}$/.test(commit)) throw new Error();
    versionStatus.value = commit === buildVersion?.commit ? "已是最新发布" : `Pages 发布版本 ${commit.slice(0, 7)}，请检查更新`;
  } catch {
    versionStatus.value = "暂时无法检查";
  }
}

function setCover(node: HTMLElement, mode: string, handle: Props["handle"]) {
  const avatar = node.querySelector(".avatar") as any;
  if (mode === academyKey) {
    avatar.setBackgroundImage("image/guozhan/character/gz_zhugeliang.jpg");
    return;
  }
  const cover = shortcuts[mode]?.cover;
  const background = (cover || lib.config.all.stockmode.includes(mode)) ? handle(cover || mode) : lib.mode[mode].splash;
  const link = lib.init.parseResourceAddress(background);
  if (link.protocol === "db:") avatar.setBackgroundDB(link.href);
  else avatar.setBackgroundImage(link.href);
}

function changeStyle(style: string) {
  const splash = lib.onloadSplashes.find(item => item.id === style);
  if (!(splash instanceof DefaultSplash)) return;
  nodeList.value[0].parentElement!.dataset.splash_style = style;
  const handle = splash.handle.bind(splash);
  for (const node of nodeList.value) {
    setCover(node, entries[Number(node.getAttribute("index"))], handle);
  }
}

onMounted(() => {
  const request = sessionStorage.getItem(academyKey);
  sessionStorage.removeItem(academyKey);
  if (request && academy.value) {
    const [chapter, step] = request.split("/").map(Number);
    if (chapters[chapter - 1]?.steps[step]) teach(chapter, step);
    else academy.value.open(chapter || 0);
  }
  if (canCheckVersion) void checkPublishedVersion();

  nodeList.value.forEach(async (node: HTMLElement) => {
    const index = parseInt(node.getAttribute("index") || "0");
    const mode = entries[index];

    function activate() {
      if (clicked) return;
      if (mode === academyKey) { academy.value?.open(); return; }
      if (mode === rosterKey) {
        void roster.value?.open();
        return;
      }
      if (mode === deckKey) { deck.value?.open(); return; }
      if (mode === appearanceKey) { settings.value?.open("display"); return; }
      clicked = true;
      props.click(mode, node);
    }

    // 弹窗在原生 click 后打开，避免 touchend 后合成的点击落在遮罩上。
    if (shortcuts[mode]) node.addEventListener("click", activate);
    else (node as any).listen(activate);
    node.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (!event.repeat) activate();
    });

    setCover(node, mode, props.handle);

    if (!lib.config.touchscreen) {
      node.addEventListener("mousedown", () => node.classList.add("glow"));
      node.addEventListener("mouseup", () => node.classList.remove("glow"));
      node.addEventListener("mouseleave", () => node.classList.remove("glow"));
    }

    await delay(index * 100);
    (node as any).show();
  });
});
</script>

<style scoped>
.academy-badge {position:absolute;bottom:16px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:6px 9px;color:#34240d;background:#efcf91;border-radius:5px;font: bold clamp(12px, 2vw, 15px) system-ui;z-index:3}
#splash > div:has(.academy-badge) > .splashtext {bottom:60px}
.home-settings,.adjust {
  position: absolute;
  z-index: 3;
  min-height: 46px;
  padding: 6px 14px;
  touch-action: manipulation;
  color: #fff1ce;
  background: #191e20ed;
  border: 1px solid #b59c68;
  border-radius: 8px;
  font: 16px/1.3 system-ui, sans-serif;
  cursor: pointer;
}
.home-settings { top: max(10px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); }
.home-settings::before { content: "⚙" / ""; margin-right: 5px; }
.adjust {
  bottom: 8px;
  left: 8px;
  width: calc(100% - 16px);
  min-height: 52px;
  padding: 4px 0;
  font-weight: 600;
}
.adjust span { display: block; white-space: normal; color: #f7f4ed; font: 14px/1.4 system-ui, sans-serif; }
#splash > div[link="guozhan"] > .splashtext { bottom: 66px; }
@media (max-height: 540px) and (orientation: portrait), (max-height: 375px) and (orientation: landscape) {
  .adjust { min-height: 46px; bottom: 5px; padding: 2px 0; }
  #splash > div[link="guozhan"] > .splashtext { bottom: 54px; }
}
@media (max-width: 695px) and (orientation: landscape) {
  .adjust { width: 100%; left: 0; bottom: 0; }
  .adjust span { font-size: 12px; }
}

.build-version {
  position: fixed;
  inset-inline-start: max(8px, env(safe-area-inset-left));
  inset-block-end: max(8px, env(safe-area-inset-bottom));
  z-index: 2;
  box-sizing: border-box;
  max-width: min(24rem, calc(100vw - 16px));
  padding: 6px 10px;
  border: 1px solid #ffffff38;
  border-radius: 8px;
  background: #192026ee;
  color: #f7f5ef;
  font: 12px/1.35 system-ui, sans-serif;
  text-align: start;
  white-space: normal;
}

.build-version header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 8px;
}

.build-version a {
  color: #f7f5ef;
  font-family: monospace;
}

.build-version-status {
  color: #bbdfc9;
}

.build-version p {
  display: -webkit-box;
  margin: 3px 0 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
@media (max-height: 720px), (max-width: 359px) {
  .build-version p { display: none; }
}
</style>
