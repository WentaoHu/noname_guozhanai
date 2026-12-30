<template>
  <div
    class="hidden"
    v-for="(mode, index) in entries"
    :key="mode"
    :link="mode === rosterKey || mode === deckKey ? null : mode"
    :class="{ 'roster-entry': mode === rosterKey }"
    :index="index"
    role="button"
    tabindex="0"
    :aria-label="mode === rosterKey ? '将池' : mode === deckKey ? '牌堆' : get.translation(mode)"
    ref="nodeList"
  >
    <div class="splashtext">
      {{ get.verticalStr(mode === rosterKey ? "将池" : mode === deckKey ? "牌堆" : get.translation(mode)) }}
    </div>
    <div class="avatar"></div>
    <button v-if="mode === 'guozhan'" class="adjust" @keydown.stop @touchend.stop @click.stop="settings?.open('rules')">
      <span>{{ summary }}</span>调整规则
    </button>
  </div>
  <GuozhanRoster v-if="entries.includes(rosterKey)" ref="roster" />
  <GuozhanDeck v-if="entries.includes(deckKey)" ref="deck" @change="refreshSummary" />
  <button v-if="entries.includes('guozhan')" class="home-settings" @click="settings?.open()">设置</button>
  <GuozhanSettings v-if="entries.includes('guozhan')" ref="settings" @close="refreshSummary" @legacy="startLegacy" />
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
import { delay } from "@/util/index.js";
import GuozhanRoster from "./GuozhanRoster.vue";
import GuozhanSettings from "./GuozhanSettings.vue";
import GuozhanDeck from "./GuozhanDeck.vue";

declare const __NONAME_BUILD_VERSION__: { commit: string; summary: string } | null;

interface Props {
  handle: (mode: string) => string;
  click: (mode: string, node: HTMLElement) => void;
}

const props = defineProps<Props>();

const rosterKey = "guozhan-roster";
const deckKey = "guozhan-deck";
const entries = [...lib.config.all.mode];
if (entries.includes("guozhan")) entries.push(rosterKey, deckKey);
const roster = ref<InstanceType<typeof GuozhanRoster>>();
const deck = ref<InstanceType<typeof GuozhanDeck>>();
const nodeList = ref<HTMLElement[]>([]);
let clicked = false;
const settings = ref<InstanceType<typeof GuozhanSettings>>();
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
    const response = await fetch(new URL("build-version.json", document.baseURI), {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error();
    const { commit } = await response.json();
    if (typeof commit !== "string" || !/^[a-f0-9]{40}$/.test(commit)) throw new Error();
    versionStatus.value = commit === buildVersion?.commit ? "已是最新发布" : `线上版本 ${commit.slice(0, 7)}`;
  } catch {
    versionStatus.value = "暂无法检查";
  }
}

onMounted(() => {
  if (canCheckVersion) void checkPublishedVersion();

  nodeList.value.forEach(async (node: HTMLElement) => {
    const index = parseInt(node.getAttribute("index") || "0");
    const mode = entries[index];

    function activate() {
      if (clicked) return;
      if (mode === rosterKey) {
        void roster.value?.open();
        return;
      }
      if (mode === deckKey) { deck.value?.open(); return; }
      clicked = true;
      props.click(mode, node);
    }

    (node as any).listen(activate);
    node.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (!event.repeat) activate();
    });

    const avatar = node.querySelector(".avatar") as any;

    const image = mode === deckKey ? "single" : mode === rosterKey ? "identity" : mode;
    const background = lib.config.all.stockmode.includes(image) || mode === rosterKey || mode === deckKey
      ? props.handle(image)
      : lib.mode[image].splash;

    const link = lib.init.parseResourceAddress(background);

    if (link.protocol === "db:") {
      avatar.setBackgroundDB(link.href);
    } else {
      avatar.setBackgroundImage(link.href);
    }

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
.home-settings,.adjust {
  position: absolute;
  z-index: 3;
  padding: 7px 12px;
  color: #fff1ce;
  background: #191e20ed;
  border: 1px solid #b59c68;
  border-radius: 8px;
  font: 15px/1.4 system-ui, sans-serif;
  cursor: pointer;
}
.home-settings { top: max(10px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); }
.home-settings::before { content: "⚙" / ""; margin-right: 5px; }
.adjust { bottom: 6px; left: 5px; width: calc(100% - 10px); padding: 6px 0; }
.adjust span { display: block; white-space: normal; color: #f7f4ed; font-size: 13px; }
/* 窄卡上下排，宽卡左下保留规则入口，右侧留给竖排标题。 */
#splash > div[link="guozhan"] > .splashtext { bottom: 80px; }
#splash[data-splash_style="style2"] .adjust {
  left: 10px;
  bottom: 10px;
  width: calc(100% - 110px);
  padding: 8px 0;
}
#splash[data-splash_style="style2"] > div[link="guozhan"] > .splashtext { bottom: 10px; }

.build-version {
  position: fixed;
  inset-inline-start: max(8px, env(safe-area-inset-left));
  inset-block-end: max(8px, env(safe-area-inset-bottom));
  z-index: 2;
  box-sizing: border-box;
  max-width: min(24rem, calc(100vw - 16px));
  zoom: calc(1 / var(--game-ui-scale, 1));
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
@media (max-height: 480px) {
  .build-version p { display: none; }
}
</style>
