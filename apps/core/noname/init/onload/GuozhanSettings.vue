<template>
  <dialog ref="panel" class="gz-settings" aria-labelledby="settings-title"
    @touchstart.stop @touchend.stop @touchmove.stop @wheel.stop @keydown.stop
    @cancel.prevent="back" @click.stop="outside" @close="emit('close')">
    <header>
      <button v-if="page !== root" @click="page = root">返回</button>
      <h2 id="settings-title">{{ titles[page] }}</h2>
      <button @click="close">{{ playing ? "继续游戏" : "完成" }}</button>
    </header>
    <main :key="page">
      <template v-if="page === 'quick'">
        <div class="actions">
          <button @click="run(ui.click.auto)" :disabled="ui.auto?.classList.contains('hidden')">{{ _status.auto ? "取消托管" : "托管" }}</button>
          <button @click="run(ui.click.pause)">记录</button>
        </div>
        <SettingRows :fields="volume" />
        <nav class="quick-links">
          <button class="link" @click="page = 'display'">显示与操作</button>
          <button class="link" @click="page = 'help'">国战规则</button>
          <button class="link" @click="page = 'advanced'">高级设置</button>
        </nav>
        <div class="actions end">
          <button @click="leave(false)">重新开始</button>
          <button @click="leave(true)">返回主屏</button>
        </div>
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
        <SettingRows :fields="display" />
        <label>界面缩放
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
  </dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from "vue";
import { game, lib, ui, _status } from "noname";
import { volume, display, sound } from "./guozhanSettings.js";
import SettingRows from "./SettingRows.vue";

const props = defineProps<{ playing?: boolean }>();
const emit = defineEmits(["close", "legacy"]);
const panel = ref<HTMLDialogElement>();
const titles = { home: "设置", rules: "对局规则", quick: "快捷菜单", display: "显示与操作", advanced: "高级设置", help: "国战规则" };
const root = props.playing ? "quick" : "home";
const page = ref<keyof typeof titles>(root);
const rules = ["player_number", "choice_num", "initshow_draw", "aozhan"];
const moreRules = ["double_hp", "free_choose", "change_identity", "change_choice", "change_card", "zhulian"];
const zoom = ref(lib.config.ui_zoom || "100%");
const sizes = [...new Set(["75%", "85%", "90%", "100%", "110%", "125%", "150%", zoom.value])]
  .sort((a,b) => parseInt(a) - parseInt(b));

function changeZoom(event: Event) {
  const select = event.target as HTMLSelectElement;
  // 与旧版共用缩放确认和布局刷新逻辑。
  lib.configMenu.appearence.config.ui_zoom.onblur({ target: { innerText: select.value } });
  zoom.value = select.value = lib.config.ui_zoom || "100%";
}
function open(initial: "home" | "rules" | "quick" = root) {
  page.value = initial;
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
  if (!_status.over && !confirm(home ? "结束当前对局并返回主屏？" : "放弃当前对局并重新开始？")) return;
  if (home) {
    sessionStorage.setItem(lib.configprefix + "returnToSplash", "true");
    game.exitOnlineRoom();
  } else {
    game.restartOnlineRoom();
  }
}
onMounted(() => { if (props.playing) open(); });
onBeforeUnmount(close);
defineExpose({ open });
</script>

<style scoped>
:global(#shortcut.guozhan-quick > div) { display: none; }

.gz-settings {
  box-sizing: border-box;
  width: min(420px, 94vw);
  max-height: 92vh;
  padding: 0;
  margin: auto;
  border: 1px solid #928263;
  border-radius: 14px;
  background: #212421;
  color: #f5efe3;
  font: 16px/1.45 system-ui, sans-serif;
  text-align: left;
  white-space: normal;
  color-scheme: dark;
  overscroll-behavior: contain;
}
.gz-settings[open] { display: flex; flex-direction: column; }
.gz-settings::backdrop { background: #080a0bb0; }
header,.actions,:deep(label) { display: flex; align-items: center; gap: 10px; }
header { padding: 12px 16px; border-bottom: 1px solid #ffffff29; }
h2 { flex: 1; font-size: 19px; margin: 0; }
main { padding: 8px 16px 14px; overflow: auto; touch-action: pan-y; }
button,:deep(select) {
  color: inherit;
  font: inherit;
  border: 1px solid #867755;
  background: #3a382e;
  border-radius: 7px;
  padding: 7px 12px;
  cursor: pointer;
}
button:hover,summary:hover { color: #ffdb94; }
button:disabled { opacity: .5; }
header button:last-child { background: #665237; }
.actions { margin: 6px 0; }
.actions button { flex: 1; }
.end { margin-top: 16px; }
.end button { color: #efc6aa; background: transparent; }
:deep(label),.link,summary { min-height: 46px; border-bottom: 1px solid #ffffff1c; }
:deep(label) { justify-content: space-between; }
.link { display: block; width: 100%; text-align: left; padding: 0; border-width: 0 0 1px; background: transparent; border-radius: 0; }
.link::after { content: "›" / ""; float: right; font-size: 21px; color: #d7b97e; }
summary { line-height: 46px; cursor: pointer; color: #e4c694; }
article { line-height: 1.7; }
article :deep(ul) { padding-left: 22px; }
@media (max-height: 480px) and (min-width: 540px) {
  .gz-settings { width: min(580px, 94vw); }
  header { padding: 7px 14px; }
  main { padding: 4px 14px 10px; }
  .quick-links { display: flex; gap: 12px; }
  .quick-links button { flex: 1; }
  .end { margin-top: 10px; }
}
</style>
