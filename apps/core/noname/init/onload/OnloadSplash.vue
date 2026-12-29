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
  </div>
  <GuozhanRoster v-if="entries.includes(rosterKey)" ref="roster" />
  <GuozhanDeck v-if="entries.includes(deckKey)" ref="deck" />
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
import { lib, get } from "noname";
import { delay } from "@/util/index.js";
import GuozhanRoster from "./GuozhanRoster.vue";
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
</style>
