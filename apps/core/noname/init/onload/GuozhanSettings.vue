<template>
  <dialog ref="panel" class="gz-settings" aria-labelledby="settings-title"
    @touchstart.stop @touchend.stop @touchmove.stop @wheel.stop @keydown.stop
    @cancel.prevent="back" @click.stop="outside" @close="emit('close')">
    <header>
      <button v-if="page !== root" class="back" @click="back">返回</button>
      <h2 id="settings-title" ref="heading" tabindex="-1">{{ titles[page] }}</h2>
      <button class="resume" @click="close">{{ playing && !waiting ? "继续游戏" : "完成" }}</button>
    </header>
    <nav v-if="page === 'display'" class="categories" aria-label="显示与操作分类">
      <button v-for="name in categoryNames" :key="name" :aria-pressed="category === name"
        @click="category = name">{{ name }}</button>
    </nav>
    <main :key="page === 'display' ? category : page" :class="page">
      <template v-if="page === 'quick'">
        <section v-if="!waiting" class="actions" aria-label="对局操作">
          <button @click="run(ui.click.auto)" :disabled="ui.auto?.classList.contains('hidden')">{{ _status.auto ? "取消托管" : "托管" }}</button>
          <button @click="run(ui.click.pause)">记录</button>
        </section>
        <button v-else class="link network-link" @click="page = 'network'">联机资料与网络</button>
        <section class="volume" aria-labelledby="quick-audio-title">
          <h3 id="quick-audio-title">声音</h3>
          <SettingRows :fields="volume" />
        </section>
        <nav class="quick-links" aria-label="设置">
          <button class="link" @click="page = 'controls'">操作设置</button>
          <button class="link" @click="page = 'advanced'">高级设置</button>
        </nav>
      </template>
      <SettingRows v-else-if="page === 'controls'" :fields="display" />
      <template v-else-if="page === 'network'">
        <label>联机昵称
          <input v-model.trim="nickname" maxlength="12" @change="saveNickname" />
        </label>
        <label>联机大厅
          <input v-model.trim="hall" placeholder="IP:8082" @change="saveHall" />
        </label>
        <label>显示大厅按钮
          <input type="checkbox" role="switch" :checked="get.config('hall_button', 'connect')" @change="toggleHall" />
        </label>
      </template>
      <template v-else-if="page === 'home'">
        <button class="link" @click="close(); emit('match-settings')">对局规则</button>
        <SettingRows :fields="volume" />
        <button class="link" @click="page = 'display'">显示与操作</button>
        <button class="link" @click="page = 'advanced'">高级设置</button>
      </template>
      <template v-else-if="page === 'display'">
        <section v-if="category === '主页'" class="styles" aria-label="主页样式">
          <button v-for="(name, id) in styles" :key="id" :aria-pressed="style === id" @click="selectStyle(id)">
            <img :src="lib.assetURL + 'image/splash/' + id + '.jpg'" alt="" />
            {{ name }}
          </button>
        </section>
        <SettingRows v-else :fields="categories[category]" v-slot="{ values }">
          <DisplayPreview v-if="category !== '操作'" :category="category" :values="values" />
        </SettingRows>
        <p v-if="category === '手牌'" class="note">隐藏卡牌背景后，重开对局即可看到纯文字牌面。</p>
        <p v-if="category === '武将'" class="note">左侧展示本机玩家的双将牌（主副将均已明置）。</p>
        <label v-if="category === '操作'">界面缩放
          <select :value="zoom" @change="changeZoom">
            <option v-for="size in sizes" :key="size">{{ size }}</option>
          </select>
        </label>
      </template>
      <template v-else-if="page === 'advanced'">
        <SettingRows :fields="sound" />
        <button v-if="playing" class="link" :disabled="!ui.click.configMenu" @click="ui.click.legacyConfig()">旧版菜单</button>
        <button v-else class="link" @click="close(); emit('legacy')">开局并打开旧版菜单</button>
        <button v-if="!playing" class="link help-link" @click="openHelp">国战规则</button>
      </template>
      <template v-else-if="page === 'help'">
        <button class="link" @click="page = 'book'">新手手册 · 常用牌和联机</button>
        <article v-if="help" v-html="help"></article>
        <p v-else class="note" role="status">{{ helpStatus }}</p>
      </template>
      <section v-else-if="page === 'book'">
        <article v-for="[title, body] in handbook" :key="title"><b>{{ title }}</b><p>{{ body }}</p></article>
      </section>
    </main>
    <footer v-if="page === 'quick'" class="actions end">
      <button v-if="!online" class="restart" @click="leave(false)">重新开始</button>
      <button @click="leave(true)">返回主屏</button>
    </footer>
  </dialog>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from "vue";
import { game, get, lib, ui, _status } from "noname";
import { handbook } from "./academy.js";
import { volume, display, sound, table, cards, generals } from "./guozhanSettings.js";
import DisplayPreview from "./DisplayPreview.vue";
import SettingRows from "./SettingRows.vue";

const props = defineProps<{ playing?: boolean; online?: boolean; waiting?: boolean }>();
const emit = defineEmits(["close", "legacy", "style-change", "match-settings"]);
const panel = ref<HTMLDialogElement>();
const heading = ref<HTMLHeadingElement>();
const titles = { home: "设置", quick: "快捷菜单", controls: "操作设置", network: "联机资料与网络", display: "界面设置", advanced: "高级设置", help: "国战规则", book: "新手手册" };
const categories = { 手牌: cards, 武将: generals, 背景: table, 操作: display };
type Category = keyof typeof categories | "主页";
const categoryNames = Object.keys(categories) as Category[];
categoryNames.unshift("主页");
const category = ref<Category>("操作");
const styles = { style1: "武将竖牌", style2: "铁骑方阵" };
const style = ref(lib.config.splash_style);
function selectStyle(id: keyof typeof styles) {
  style.value = id;
  game.saveConfig("splash_style", id);
  emit("style-change", id);
}
const root = props.playing ? "quick" : "home";
const page = ref<keyof typeof titles>(root);
const help = ref("");
const helpStatus = ref("");
watch(page, () => {
  if (panel.value?.open) heading.value?.focus();
}, { flush: "post" });
const zoom = ref(lib.config.ui_zoom || "100%");
const sizes = [...new Set(["75%", "85%", "90%", "100%", "110%", "125%", "150%", zoom.value])]
  .sort((a,b) => parseInt(a) - parseInt(b));

const nickname = ref(lib.config.connect_nickname || "无名玩家");
const hall = ref(get.config("hall_ip", "connect") || lib.hallURL);

function saveNickname() {
  const name = nickname.value.replace(/[<>&]/g, "");
  nickname.value = !name || get.is.banWords(name) ? "无名玩家" : name;
  game.saveConfig("connect_nickname", nickname.value);
  game.saveConfig("connect_nickname", nickname.value, "connect");
}
function saveHall() {
  hall.value ||= lib.hallURL;
  game.saveConfig("hall_ip", hall.value, "connect");
}
function toggleHall(event: Event) {
  lib.mode.connect.config.hall_button.onclick((event.target as HTMLInputElement).checked);
}

function changeZoom(event: Event) {
  const select = event.target as HTMLSelectElement;
  // 与旧版共用缩放确认和布局刷新逻辑。
  lib.configMenu.appearence.config.ui_zoom.onblur({ target: { innerText: select.value } });
  zoom.value = select.value = lib.config.ui_zoom || "100%";
}
function open(initial: "home" | "quick" | "display" = root) {
  page.value = initial;
  category.value = initial === "display" ? "主页" : "操作";
  zoom.value = lib.config.ui_zoom || "100%";
  panel.value?.showModal();
}
function close() {
  panel.value?.close();
}
async function openHelp() {
  page.value = "help";
  if (help.value) return;
  helpStatus.value = "正在加载规则…";
  try {
    // 主屏尚未载入国战模式，直接读取与模式共用的规则说明。
    const url = new URL("mode/guozhan/src/help/index.js", document.baseURI).href;
    const { default: rules } = await import(/* @vite-ignore */ url);
    help.value = rules["国战模式"];
  } catch {
    helpStatus.value = "规则说明加载失败，返回后可重试。";
  }
}
function back() {
  if (page.value === "book") page.value = "help";
  else if (page.value === "help") page.value = "advanced";
  else if (page.value === root) close();
  else page.value = root;
}
function outside(event: MouseEvent) {
  if (event.target === panel.value) close();
}
async function run(action: () => void) {
  // 托管、记录都会检查 paused2，等待快捷菜单释放自己申请的暂停。
  const pause = _status.pauseManager.pause2;
  ui.click.shortcut(false);
  await pause;
  action();
}
function leave(home: boolean) {
  if (!props.waiting && !_status.over && !confirm(home ? "结束当前对局并返回主屏？" : "放弃当前对局并重新开始？")) return;
  if (home) game.returnToSplash();
  else game.restartOnlineRoom();
}
onMounted(() => { if (props.playing) open(); });
onBeforeUnmount(close);
defineExpose({ open });
</script>

<style scoped>
:global(#shortcut.guozhan-quick > div) { display: none; }

.gz-settings {
  --menu-surface: #242923;
  --menu-line: #b7ab8e33;
  --menu-gold: #e7c58b;
  box-sizing: border-box;
  width: min(520px, calc(100vw - 28px));
  max-height: 94dvh;
  overflow: hidden;
  padding: 0;
  margin: auto;
  border: 1px solid #7d7159;
  border-radius: 18px;
  background: #191d19;
  box-shadow: 0 24px 64px #07090799, inset 0 1px #ffffff0d;
  color: #f2ede1;
  font: 16px/1.45 system-ui, sans-serif;
  text-align: left;
  text-shadow: none;
  white-space: normal;
  color-scheme: dark;
  overscroll-behavior: contain;
}
.gz-settings[open] { display: flex; flex-direction: column; }
.gz-settings::backdrop { background: #090c0ac2; }
header,.actions,:deep(label) { display: flex; align-items: center; gap: 10px; }
header {
  flex: none;
  padding: 14px 18px;
  border-bottom: 1px solid var(--menu-line);
  background: linear-gradient(105deg, #2f3027, #222620 75%);
}
h2 { flex: 1; font-size: 21px; line-height: 1.2; letter-spacing: .03em; margin: 0; outline: 0; }
main { min-height: 0; padding: 8px 18px 14px; overflow: auto; touch-action: pan-y; }
.network input:not([type=checkbox]) {
  box-sizing: border-box;
  min-width: 0;
  width: 55%;
  min-height: 44px;
  padding: 6px 9px;
  border: 1px solid #867755;
  border-radius: 7px;
  font: inherit;
  user-select: text;
  -webkit-user-select: text;
  color: #f5efe3;
  background: #111412;
}
button,:deep(select) {
  color: inherit;
  font: inherit;
  border: 1px solid var(--menu-line);
  background: var(--menu-surface);
  border-radius: 9px;
  padding: 7px 12px;
  cursor: pointer;
}
button { min-height: 44px; font-weight: 600; }
@media (hover: hover) {
  button:not(:disabled):hover { border-color: #ac9470; color: #ffdb94; }
}
button:focus-visible, :deep(input:focus-visible), :deep(select:focus-visible) {
  outline: 2px solid var(--menu-gold);
  outline-offset: 2px;
}
button:disabled { opacity: .5; }
.resume, .resume:not(:disabled):hover {
  padding-inline: 15px;
  border-color: #f3d8a7;
  background: linear-gradient(#efd29e, #dbb477);
  color: #302310;
  white-space: nowrap;
}
.resume:active { background: #cea568; }
.back { background: transparent; white-space: nowrap; }
.actions button { flex: 1; min-width: 0; }
footer.end {
  flex: none;
  gap: 8px;
  padding: 8px 18px;
  border-top: 1px solid var(--menu-line);
  background: #171a17;
}
.end button { background: transparent; border-color: transparent; color: #d4cabc; font-size: 15px; }
.end .restart { color: #e3b5a0; }
:deep(label),.link { min-height: 46px; border-bottom: 1px solid #ffffff1c; }
:deep(label) { justify-content: space-between; }
:deep(select) { max-width: 56%; min-width: min(145px, 44vw); text-overflow: ellipsis; }
.link { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; text-align: left; padding: 0; border-width: 0 0 1px; background: transparent; border-radius: 0; }
.link::after {
  content: "";
  flex: none;
  width: 6px;
  height: 6px;
  margin-right: 3px;
  border: solid #bca477;
  border-width: 1.5px 1.5px 0 0;
  border-radius: 0;
  transform: rotate(45deg);
}
.help-link { margin-top: 10px; color: #c9bda8; font-size: 15px; font-weight: 500; }
.styles { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding-top: 12px; }
.styles button { min-width: 0; padding: 6px 6px 10px; }
.styles img { display: block; width: 100%; margin-bottom: 8px; border-radius: 5px; }
.styles button { position: relative; }
.styles [aria-pressed=true]::after {
  content: "✓" / "";
  position: absolute;
  top: 9px;
  right: 9px;
  width: 24px;
  line-height: 24px;
  border-radius: 50%;
  background: #ebc98e;
  color: #2a2012;
}
.styles [aria-pressed=true] { border-color: #ebc98e; color: #ffdf9f; background: #53432b; }

@media (max-width: 540px) and (orientation: portrait) {
  .styles { grid-template-columns: 1fr; }
  .display-preview { height: clamp(140px, 22dvh, 180px); }
  .categories button { font-size: 15px; min-width: 0; }
}
@media (min-width: 560px) and (max-height: 540px) {
  main.display:has(.display-preview) { display: grid; grid-template-columns: 40% 1fr; column-gap: 16px; align-content: start; }
  .display-preview { grid-row: 1 / span 7; position: sticky; top: 0; align-self: start; }
  .styles { padding-top: 6px; }
  .styles img { max-height: 35dvh; object-fit: contain; }
}
.categories { flex: none; display: flex; margin: 10px 14px 0; gap: 6px; }
.categories button { flex: 1; padding-inline: 4px; }
.categories [aria-pressed=true] { background: #ebc98e; color: #2a2012; }
.note { font-size: 14px; color: #d9c6a3; margin: 12px 0 4px; }
article { line-height: 1.7; overflow-wrap: anywhere; }
article :deep(div) { position: static; display: block; font-size: 18px; font-weight: 650; color: #e4c694; }
article :deep(ul) { padding-left: 22px; }
main.quick { display: grid; gap: 12px; padding-block: 14px; }
.quick .actions button {
  min-height: 48px;
  background: linear-gradient(#2e352d, var(--menu-surface));
}
.volume {
  padding: 8px 12px 2px;
  border: 1px solid var(--menu-line);
  border-radius: 11px;
  background: #20251f;
}
.volume h3 {
  margin: 0;
  color: #d5bd96;
  font-size: 13px;
  font-weight: 650;
  letter-spacing: .08em;
}
.volume :deep(label) { min-height: 42px; border: 0; font-size: 15px; }
.volume :deep(label + label) { border-top: 1px solid var(--menu-line); }
.volume :deep(label > span) { flex: 1; min-width: 0; }
.volume :deep(input[type=range]) { flex: 1; width: 0; min-width: 0; margin: 0; }
.volume :deep(output) { color: #e7cc9e; font-variant-numeric: tabular-nums; text-align: right; }
.quick-links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.quick-links .link, .network-link {
  padding-inline: 12px;
  border: 1px solid var(--menu-line);
  border-radius: 9px;
  background: var(--menu-surface);
  font-size: 15px;
}
@media (min-width: 560px) {
  .gz-settings { width: min(640px, 94vw); }
  main.quick {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    align-items: center;
    gap: 12px 16px;
  }
  .quick-links { grid-column: 1 / -1; }
  .quick .actions button { min-height: 60px; }
}
@media (min-width: 760px) and (min-height: 560px) {
  .gz-settings { width: min(660px, 92vw); }
  header, footer.end { padding-inline: 22px; }
  main.quick { padding: 18px 22px; }
}
@media (max-height: 480px) {
  header,footer.end { padding: 6px 14px; }
  main { padding: 4px 14px 10px; }
  main.quick { gap: 8px 14px; padding-block: 6px; }
  .categories { margin-top: 6px; }
}
@media (max-width: 375px) {
  header,main,footer.end { padding-inline: 12px; }
  h2 { font-size: 18px; }
  button,:deep(select) { padding-inline: 8px; }
}
</style>
