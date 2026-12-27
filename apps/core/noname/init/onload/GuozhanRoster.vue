<template>
  <dialog
    ref="dialog" class="roster-dialog" aria-labelledby="roster-title"
    @touchstart.stop @touchmove.stop @touchend.stop @wheel.stop
    @close="selected = null"
  >
    <header class="roster-header">
      <h2 id="roster-title">国战将池</h2>
      <button type="button" @click="dialog?.close()">关闭</button>
    </header>
    <p v-if="loading" role="status">正在加载武将</p>
    <p v-else-if="!roster" role="status">将池加载失败，请关闭后重试</p>
    <template v-else>
      <nav class="roster-tabs" aria-label="武将分类">
        <button
          v-for="item in categories"
          :key="item.label"
          type="button"
          :aria-pressed="category === item"
          @click="chooseCategory(item)"
        >{{ item.label }}</button>
      </nav>
      <label class="roster-filter">
        <input type="checkbox" :checked="showUnmaintainedGuozhan(settings)" @change="toggleUnmaintained" />
        显示未维护武将
      </label>
      <section ref="body" class="roster-body" aria-label="武将列表">
        <template v-if="selected">
          <button type="button" @click="selected = null">返回列表</button>
          <h3>{{ characterName(selected) }} · {{ translate(roster.characters[selected].group) }}</h3>
          <article v-for="{ skill, name, files } in details" :key="skill">
            <header class="skill-heading">
              <h4>{{ name }}</h4>
              <button
                v-for="(file, index) in files"
                :key="file"
                type="button"
                class="skill-voice"
                :aria-label="name + '配音 ' + (index + 1)"
                :aria-pressed="playing === file"
                @click="preview(skill, file)"
              >配音 {{ index + 1 }}</button>
            </header>
            <small v-if="failed === skill" role="status">{{ notice }}</small>
            <p>{{ skillDescription(skill) }}</p>
          </article>
        </template>
        <template v-else>
          <p v-if="!sections.length">此分类暂无可浏览的武将</p>
          <section v-for="section in sections" :key="section.label" class="roster-section">
            <h3>{{ translate(section.label) }}</h3>
            <p v-if="!section.ids.length">暂无武将</p>
            <ul class="roster-grid">
              <li v-for="id in section.ids" :key="id">
                <button type="button" :data-character="id" @click="chooseCharacter(id)">
                  <img :src="portrait(id)" alt="" loading="lazy" @error="usePlaceholder" />
                  <span>{{ characterName(id) }}</span>
                </button>
              </li>
            </ul>
          </section>
        </template>
      </section>
    </template>
  </dialog>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from "vue";
import { rosterVoices } from "./rosterVoices";
import { game, get, lib } from "noname";
import {
  guozhanCategories, guozhanCategoryPacks, guozhanFactions, guozhanPackMembership,
  guozhanPoolConfigKey, guozhanRosterCharacterVisible, readGuozhanPoolSettings, showUnmaintainedGuozhan,
} from "../../../mode/guozhan/src/pool.js";

type Category = (typeof guozhanCategories)[number];
type Character = { group: string; skills: string[]; isUnseen?: boolean; img?: string; hasSkinInGuozhan?: boolean };
type Roster = {
  characters: Record<string, Character>;
  membership: Record<string, string>;
  translations: Record<string, string>;
  skills: Record<string, Skill>;
};

const dialog = ref<HTMLDialogElement>();
const body = ref<HTMLElement>();
const roster = shallowRef<Roster>();
const loading = ref(false);
const settings = ref(readGuozhanPoolSettings(false));
const category = shallowRef<Category>(guozhanCategories[0]);
const selected = ref<string | null>(null);
const categories = computed(() => guozhanCategories.filter(item => !item.unmaintained || showUnmaintainedGuozhan(settings.value)));
const sections = computed(() => {
  if (!roster.value) return [];
  const { characters, membership } = roster.value;
  const current = category.value;
  const ids = Object.keys(characters).filter(id => {
    if (current.followers) return id.startsWith("gz_shibing_");
    const info = characters[id];
    return !info.isUnseen && !id.startsWith("gz_shibing") && guozhanRosterCharacterVisible(current, info, settings.value);
  });
  if (current.followers) return [{ label: current.label, ids }];
  if (current.standard || current.byFaction) {
    return guozhanFactions.map(label => ({
      label,
      ids: ids.filter(id => current.packs?.includes(membership[id]) && characters[id].group === label),
    })).filter(section => section.ids.length);
  }
  return guozhanCategoryPacks(current, membership, ids).map(pack => ({
    label: pack === "guozhan_other" ? "其他" : pack,
    ids: ids.filter(id => (membership[id] || "guozhan_other") === pack),
  })).filter(section => section.ids.length || section.label === "guozhan_bingqing_fa");
});

async function open() {
  settings.value = readGuozhanPoolSettings(false);
  if (!categories.value.includes(category.value)) chooseCategory(categories.value[0]);
  dialog.value?.showModal();
  if (roster.value || loading.value) return;
  loading.value = true;
  try {
    // 静态网页的 getFileList 复用 web-files.json，只读目录，不预载语音。
    if (game.getFileList) {
      game.promises.getFileList("audio/skill").then(([, files]) => {
        if (files.length) voiceFiles.value = new Set(files.map(file => "skill/" + file));
      }).catch(() => { /* 离线时按技能配置尝试试听 */ });
    }
    const url = new URL("mode/guozhan/index.js", document.baseURI).href;
    const { default: mode } = await import(/* @vite-ignore */ url);
    roster.value = {
      characters: mode.characterPack.mode_guozhan,
      membership: guozhanPackMembership(mode.characterSort.mode_guozhan),
      translations: mode.translate,
      skills: Object.assign({}, ...Object.values(lib.imported.character || {}).map(pack => pack.skill), lib.skill, mode.skill),
    };
  } catch {
    roster.value = undefined;
  } finally {
    loading.value = false;
  }
}

defineExpose({ open });

function chooseCategory(next: Category) {
  category.value = next;
  selected.value = null;
  body.value?.scrollTo(0, 0);
}

function chooseCharacter(id: string) {
  selected.value = id;
  body.value?.scrollTo(0, 0);
}

function toggleUnmaintained(event: Event) {
  settings.value = { ...readGuozhanPoolSettings(false), showUnmaintained: (event.target as HTMLInputElement).checked };
  game.saveConfig(guozhanPoolConfigKey(false), settings.value);
  const id = selected.value;
  if (!categories.value.includes(category.value)) chooseCategory(categories.value[0]);
  else if (id && !sections.value.some(section => section.ids.includes(id))) selected.value = null;
}

function lookupTranslation(key: string) {
  return roster.value?.translations[key] || lib.translate[key]
    || Object.values(lib.imported.character || {}).find(pack => pack.translate?.[key])?.translate?.[key];
}

function translate(key: string) {
  return lookupTranslation(key) || get.translation(key);
}

// 将池在国战 startBefore 之前打开，按国战同样的顺序优先使用专属名，再查原武将。
function characterName(id: string) {
  return lookupTranslation(id) || translate(id.replace(/^gz_/, ""));
}

function skillTranslation(skill: string, suffix = "") {
  const inherited = roster.value?.skills[skill]?.inherit;
  return lookupTranslation(skill + suffix) || (inherited && lookupTranslation(inherited + suffix));
}

const voiceFiles = shallowRef<Set<string>>();
const details = computed(() => {
  const id = selected.value;
  const pack = roster.value;
  if (!id || !pack) return [];
  return pack.characters[id].skills.map(skill => ({
    skill,
    name: skillTranslation(skill) || get.translation(skill),
    files: rosterVoices(skill, id, pack.skills).filter(path => !voiceFiles.value || voiceFiles.value.has(path)),
  }));
});

const playing = ref("");
const failed = ref("");
const notice = ref("");
let voice: HTMLAudioElement | undefined;

function stopVoice() {
  voice?.pause();
  voice = undefined;
  playing.value = "";
  failed.value = "";
}

watch(selected, stopVoice);
onUnmounted(stopVoice);

function preview(skill: string, file: string) {
  const wasPlaying = playing.value === file;
  stopVoice();
  if (wasPlaying) return;
  if (!lib.config.background_speak || !lib.config.volumn_audio) {
    failed.value = skill;
    notice.value = "请先开启技能语音并调高音效音量";
    return;
  }
  // 主页还没有对局的 ui.window，试听使用独立的播放器。
  const audio = new Audio(lib.assetURL + "audio/" + file);
  voice = audio;
  audio.volume = lib.config.volumn_audio / 8;
  playing.value = file;
  audio.onended = () => {
    if (voice === audio) stopVoice();
  };
  audio.play().catch(() => {
    if (voice !== audio) return;
    stopVoice();
    failed.value = skill;
    notice.value = "配音暂时无法播放";
  });
}

function skillDescription(skill: string) {
  const description = skillTranslation(skill, "_info");
  if (!description) return "暂无技能说明";
  return new DOMParser().parseFromString(description, "text/html").body.textContent;
}

function portrait(id: string) {
  const info = roster.value!.characters[id];
  const original = info.hasSkinInGuozhan && get.config("guozhanSkin", "guozhan") !== false ? id : id.slice(3);
  return lib.assetURL + (info.img || `image/character/${original}.jpg`);
}

function usePlaceholder(event: Event) {
  const image = event.target as HTMLImageElement;
  if (!image.src.endsWith("/default_silhouette_male.jpg")) {
    image.src = lib.assetURL + "image/character/default_silhouette_male.jpg";
  }
}
</script>

<style scoped>
.roster-dialog button {
  border: 1px solid #a68451;
  border-radius: 6px;
  background: #493a2a;
  color: #fff2d6;
  font: inherit;
  cursor: pointer;
}

.roster-dialog {
  box-sizing: border-box;
  width: min(46rem, calc(100vw - 20px));
  height: min(38rem, calc(100dvh - 20px));
  padding: 14px;
  border: 1px solid #a68451;
  border-radius: 10px;
  background: #28221c;
  color: #f7ead1;
  font: 14px/1.45 system-ui, sans-serif;
  text-align: start;
  white-space: normal;
  overflow: hidden;
}

.roster-dialog[open] { display: flex; flex-direction: column; gap: 8px; }
.roster-dialog::backdrop { background: #0009; }
.roster-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.roster-header h2, .roster-dialog h3, .roster-dialog h4 { margin: 0; }
.roster-dialog p { margin: 4px 0 10px; }
.roster-dialog button { min-height: 34px; padding: 4px 10px; }
.skill-heading { position: static; display: flex; flex-wrap: wrap; align-items: center; gap: 7px; margin-top: 6px; }
.skill-heading h4 { margin-inline-end: 4px; font-size: 15px; }
.roster-body .skill-voice {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 4px 10px;
  color: #ffdfaa;
  white-space: nowrap;
}
.skill-voice::before {
  content: "";
  border-block: 5px solid transparent;
  border-left: 8px solid currentColor;
}
.skill-voice[aria-pressed="true"] { background: #805f30; color: #fff4db; border-color: #ffe0a0; }
.skill-voice[aria-pressed="true"]::before {
  width: 8px;
  height: 8px;
  border: 0;
  background: currentColor;
}
.roster-tabs { display: flex; flex-wrap: wrap; gap: 5px; }
.roster-tabs button[aria-pressed="true"] { background: #795c35; border-color: #e0bd7e; }
.roster-filter { display: flex; align-items: center; gap: 5px; align-self: flex-start; cursor: pointer; }
.roster-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
}
.roster-section + .roster-section { margin-top: 12px; }
.roster-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(77px, 1fr));
  gap: 7px;
  list-style: none;
  margin: 5px 0 0;
  padding: 0;
}
.roster-grid button { display: flex; flex-direction: column; width: 100%; padding: 0; overflow: hidden; }
.roster-grid img { width: 100%; aspect-ratio: 5 / 6; object-fit: cover; object-position: top; }
.roster-grid span { align-self: center; padding: 4px; }
</style>
