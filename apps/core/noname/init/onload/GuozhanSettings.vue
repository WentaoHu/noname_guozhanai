<template>
  <dialog ref="panel" class="gz-settings" aria-labelledby="settings-title"
    @touchstart.stop @touchend.stop @touchmove.stop @wheel.stop @keydown.stop
    @cancel.prevent="back" @click.stop="outside" @close="emit('close')">
    <header>
      <button v-if="page !== root" @click="page = root">返回</button>
      <h2 id="settings-title">{{ page === "display" ? "界面设置" : titles[page] }}</h2>
      <button @click="close">{{ playing && !waiting ? "继续游戏" : "完成" }}</button>
    </header>
    <nav v-if="page === 'display'" class="categories" aria-label="显示与操作分类">
      <button v-for="name in categoryNames" :key="name" :aria-pressed="category === name"
        @click="category = name">{{ name }}</button>
    </nav>
    <main :key="page === 'display' ? category : page" :class="page">
      <template v-if="page === 'quick'">
        <section v-if="!waiting" class="actions">
          <button @click="run(ui.click.auto)" :disabled="ui.auto?.classList.contains('hidden')">{{ _status.auto ? "取消托管" : "托管" }}</button>
          <button @click="run(ui.click.pause)">记录</button>
        </section>
        <button v-else class="link" @click="page = 'network'">联机资料与网络</button>
        <section class="volume">
          <SettingRows :fields="volume" />
        </section>
        <nav class="quick-links">
          <button class="link" @click="page = 'controls'">操作设置</button>
          <button v-if="!waiting" class="link" @click="page = 'help'">国战规则</button>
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
        <button class="link" @click="page = 'rules'">对局规则</button>
        <SettingRows :fields="volume" />
        <button class="link" @click="page = 'display'">显示与操作</button>
        <button class="link" @click="page = 'advanced'">高级设置</button>
      </template>
      <template v-else-if="page === 'rules'">
        <SettingRows :fields="rules" />
        <details>
          <summary>更多规则</summary>
          <SettingRows :fields="moreRules" />
        </details>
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
        <p v-if="category === '武将'" class="note">布局会同时调整武将牌、座位和手牌区。</p>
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
      </template>
      <article v-else-if="page === 'help'" v-html="lib.help['国战模式']"></article>
    </main>
    <footer v-if="page === 'quick'" class="actions end">
      <button v-if="!online" @click="leave(false)">重新开始</button>
      <button @click="leave(true)">返回主屏</button>
    </footer>
  </dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from "vue";
import { game, get, lib, ui, _status } from "noname";
import { volume, display, sound, table, cards, generals } from "./guozhanSettings.js";
import DisplayPreview from "./DisplayPreview.vue";
import SettingRows from "./SettingRows.vue";

const props = defineProps<{ playing?: boolean; online?: boolean; waiting?: boolean }>();
const emit = defineEmits(["close", "legacy", "style-change"]);
const panel = ref<HTMLDialogElement>();
const titles = { home: "设置", rules: "对局规则", quick: "快捷菜单", controls: "操作设置", network: "联机资料与网络", display: "显示与操作", advanced: "高级设置", help: "国战规则" };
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
const rules = ["player_number", "choice_num", "initshow_draw", "aozhan"];
const moreRules = ["double_hp", "free_choose", "change_identity", "change_choice", "change_card", "zhulian"];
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
function open(initial: "home" | "rules" | "quick" | "display" = root) {
  page.value = initial;
  category.value = initial === "display" ? "主页" : "操作";
  zoom.value = lib.config.ui_zoom || "100%";
  panel.value?.showModal();
}
function close() {
  panel.value?.close();
}
function back() {
  if (page.value === root) close();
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
  box-sizing: border-box;
  width: min(540px, 95vw);
  max-height: 94dvh;
  overflow: hidden;
  padding: 0;
  margin: auto;
  border: 1px solid #928263;
  border-radius: 14px;
  background: #212421;
  color: #f5efe3;
  font: 17px/1.45 system-ui, sans-serif;
  text-align: left;
  white-space: normal;
  color-scheme: dark;
  overscroll-behavior: contain;
}
.gz-settings[open] { display: flex; flex-direction: column; }
.gz-settings::backdrop { background: #080a0bb0; }
header,.actions,:deep(label) { display: flex; align-items: center; gap: 10px; }
header { flex: none; padding: 12px 18px; border-bottom: 1px solid #ffffff29; }
h2 { flex: 1; font-size: 21px; margin: 0; }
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
  border: 1px solid #867755;
  background: #3a382e;
  border-radius: 7px;
  padding: 7px 12px;
  cursor: pointer;
}
button { min-height: 44px; font-weight: 600; }
button:hover,summary:hover { color: #ffdb94; }
button:disabled { opacity: .5; }
header button:last-child { background: #665237; }
.actions { margin: 6px 0; }
.actions button { flex: 1; }
footer.end { flex: none; margin: 0; padding: 12px 18px; border-top: 1px solid #ffffff29; background: #191c19; }
.end button { min-height: 48px; font-size: 18px; }
.end button:first-child { color: #ffd8bf; background: #47362c; border-color: #b78665; }
.end button:last-child { color: #2a2012; background: #ebc98e; border-color: #ffdc9e; }
:deep(label),.link,summary { min-height: 46px; border-bottom: 1px solid #ffffff1c; }
:deep(label) { justify-content: space-between; }
:deep(select) { max-width: 56%; min-width: min(145px, 44vw); text-overflow: ellipsis; }
.link { display: block; width: 100%; text-align: left; padding: 0; border-width: 0 0 1px; background: transparent; border-radius: 0; }
.link::after { content: "›" / ""; float: right; font-size: 21px; color: #d7b97e; }
summary { line-height: 46px; cursor: pointer; color: #e4c694; }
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
/* 宽屏时让常用操作与音量各占一列。底部操作不参与内容滚动。 */
.quick-links { display: grid; gap: 8px; margin-top: 10px; }
.quick-links .link { padding: 0 12px; background: #ffffff0a; border: 1px solid #ffffff29; border-radius: 7px; }
@media (min-width: 560px) {
  .gz-settings { width: min(640px, 94vw); }
  main.quick {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
    column-gap: 22px;
  }
  .quick-links { grid-column: 1 / -1; grid-template-columns: repeat(3, 1fr); }
  .quick .actions button { min-height: 58px; font-size: 18px; }
  .volume :deep(input[type=range]) { width: min(19vw, 152px); }
}
@media (min-width: 760px) and (min-height: 560px) {
  .gz-settings { width: min(680px, 92vw); font-size: 18px; }
  .quick { padding: 16px 22px 22px; }
  .quick-links { gap: 12px; margin-top: 16px; }
  .quick-links button,:deep(label) { min-height: 54px; }
  .quick .actions button { min-height: 68px; }
  footer.end { padding: 16px 22px; }
  .end button { min-height: 54px; font-size: 19px; }
}
@media (max-height: 480px) {
  header,footer.end { padding: 7px 14px; }
  main { padding: 4px 14px 10px; }
  .quick-links { margin-top: 6px; }
  .categories { margin-top: 6px; }
}
@media (max-width: 375px) {
  header,footer.end { padding-inline: 10px; }
  h2 { font-size: 18px; }
  button,:deep(select) { padding-inline: 8px; }
}
</style>
