<template>
  <dialog
    ref="dialog" class="roster-dialog" aria-labelledby="roster-title"
    @touchstart.stop @touchmove.stop @touchend.stop @wheel.stop
    @close="selected = null"
  >
    <header class="roster-header">
      <button v-if="selected" type="button" @click="selected = null">返回列表</button>
      <h2 id="roster-title">{{ selected ? "武将详情" : "国战将池" }}</h2>
      <button v-if="roster" type="button" :aria-expanded="configuring" @click="toggleSettings">{{ configuring ? "返回武将" : "将池设置" }}</button>
      <button type="button" @click="dialog?.close()">关闭</button>
    </header>
    <p v-if="loading" role="status">正在加载武将</p>
    <p v-else-if="!roster" role="status">将池加载失败，请关闭后重试</p>
    <section v-else-if="configuring" class="roster-body" aria-label="将池设置">
      <p>单机设置自动保存，下局生效。开启超过四个势力时，每局随机保留四个。</p>
      <p v-if="jinLocked">启用晋标准包前，请在国战牌堆中选择「汉晋应变」并开启应变。</p>
      <section v-for="group in controls" :key="group.label" class="roster-section">
        <h3>{{ group.label }}</h3>
        <div class="options">
          <button v-for="option in group.items" :key="option.key" type="button" role="switch"
            :disabled="blocked(option.key)" :aria-checked="option.enabled" @click="saveOption(group.field, option.key, !option.enabled)">
            {{ option.label }}
          </button>
        </div>
      </section>
    </section>
    <template v-else>
      <nav v-if="!selected" class="roster-tabs" aria-label="武将分类">
        <button
          v-for="item in categories"
          :key="item.label"
          type="button"
          :aria-pressed="category === item"
          @click="chooseCategory(item)"
        >{{ item.label }}</button>
      </nav>
      <div v-if="!selected" class="roster-summary">
        <label class="roster-filter">
          <input type="checkbox" :checked="showUnmaintainedGuozhan(settings)" @change="toggleUnmaintained" />
          显示未维护武将
        </label>
        <small>单机 · 自动保存，下局生效</small>
      </div>
      <section ref="body" class="roster-body" :aria-label="selected ? '武将详情' : '武将列表'">
        <div v-if="selected" class="profile">
          <img :key="selected" class="portrait" :src="portrait(selected)" :alt="characterName(selected)" @error="usePlaceholder" />
          <div class="identity-row">
            <h3>{{ characterName(selected) }} · {{ factions(selected) }}</h3>
            <strong v-if="commander" class="commander">统领</strong>
            <button v-if="!category.followers" type="button" role="switch" :disabled="blocked(selected)" :aria-checked="!blocked(selected) && !banned.includes(selected)"
              @click="toggleCharacter(selected)">{{ status(selected) }}</button>
          </div>
          <div class="abilities">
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
            <section v-if="commander" class="retinue">
              <header class="skill-heading">
                <img :src="portrait(commander.follower)" alt="" @error="usePlaceholder" />
                <div>
                  <h4>{{ commander.unique ? "偏将（限一）" : "翼从" }} · {{ commander.name }}</h4>
                  <small>印牌【{{ commander.cardName }}】{{ commander.ignoreDistance ? "（无距离限制）" : "" }}</small>
                </div>
              </header>
              <p v-for="skill in commander.skills" :key="skill">
                <b>{{ skillTranslation(skill) || translate(skill) }}</b>{{ skillDescription(skill) }}
              </p>
            </section>
            <section v-if="rating" class="rating">
              <details :key="selected" class="rating-info">
                <summary>
                  <h4>单将基础分 <strong>{{ rating.baseScore }}</strong> / 100 <span aria-label="评分说明">ⓘ</span><small>各项满分 10 分</small></h4>
                </summary>
                <p>{{ rating.explanation }}</p>
              </details>
              <div class="dimensions">
                <span v-for="{ label, value } in rating.dimensions" :key="label">
                  {{ label }}
                  <meter min="0" max="10" :value="value" :aria-label="label" />
                  {{ value }}
                </span>
              </div>
            </section>
          </div>
        </div>
        <template v-else>
          <p v-if="!sections.length">此分类暂无可浏览的武将</p>
          <section v-for="section in sections" :key="section.label" class="roster-section">
            <div class="skill-heading">
              <h3>{{ translate(section.label) }}</h3>
              <button v-if="category.followers" type="button" role="switch" :aria-checked="guozhanCommandersEnabled(settings)"
                @click="saveOption('', 'commanders', !guozhanCommandersEnabled(settings))">启用统领</button>
              <template v-else>
                <button type="button" role="switch" :disabled="blocked(section.ids[0])" :aria-checked="packEnabled(section.ids[0])"
                  @click="togglePack(section.ids[0])">{{ packLabel(section.ids[0]) }}</button>
                <small>入池 {{ section.ids.filter(available).length }} / {{ section.ids.length }}</small>
              </template>
            </div>
            <ul class="roster-grid">
              <li v-for="id in section.ids" :key="id">
                <button type="button" :data-character="id" @click="chooseCharacter(id)">
                  <strong v-if="roster.commanderInfo(id)" class="commander">统领</strong>
                  <img :src="portrait(id)" alt="" loading="lazy" @error="usePlaceholder" />
                  <span>{{ characterName(id) }}</span>
                  <small>{{ factions(id) }}</small>
                </button>
                <button v-if="!category.followers" type="button" role="switch" :aria-label="characterName(id)"
                  :disabled="blocked(id)" :aria-checked="!blocked(id) && !banned.includes(id)" @click="toggleCharacter(id)">{{ status(id) }}</button>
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
  guozhanCharacterFactions, guozhanCharacterEnabled, guozhanCommandersEnabled, guozhanExpansionSwitches, guozhanFactionEnabled, guozhanPackEnabled,
  guozhanCategories, guozhanCategoryPacks, guozhanFactions, guozhanPackMembership,
  canEnableJin, guozhanPoolConfigKey, guozhanRosterCharacterVisible, readGuozhanPoolSettings, showUnmaintainedGuozhan,
} from "../../../mode/guozhan/src/pool.js";

type Category = (typeof guozhanCategories)[number];
type Character = { group: string; doubleGroup?: string[]; skills: string[]; isUnseen?: boolean; img?: string; hasSkinInGuozhan?: boolean };
type GetRating = typeof import("../../../mode/guozhan/src/info/baseRank.js").guozhanRating;
type Roster = {
  commanderInfo: typeof import("../../../mode/guozhan/src/commanders.js").getCommanderInfo;
  getRating?: GetRating;
  characters: Record<string, Character>;
  membership: Record<string, string>;
  translations: Record<string, string>;
  skills: Record<string, Skill>;
};

const dialog = ref<HTMLDialogElement>();
const body = ref<HTMLElement>();
const roster = shallowRef<Roster>();
const loading = ref(false);
const configuring = ref(false);
const banned = shallowRef<string[]>([]);
const settings = shallowRef(readGuozhanPoolSettings(false));
const deckMode = ref("normal");
const jinLocked = computed(() => !canEnableJin(settings.value, deckMode.value));
function blocked(key: string) {
  const info = roster.value?.characters[key];
  return jinLocked.value && (key === "jin" || key === "guozhan_hanjin_jin" || info?.group === "jin" || info?.doubleGroup?.includes("jin") === true);
}
const category = shallowRef<Category>(guozhanCategories[0]);
const selected = ref<string | null>(null);
const commander = computed(() => {
  const pack = roster.value;
  if (!selected.value || !pack) return;
  const entry = pack.commanderInfo(selected.value);
  const follower = entry && pack.characters[entry.follower];
  return follower && guozhanRosterCharacterVisible(follower) ? entry : undefined;
});
const rating = computed(() => selected.value && roster.value?.getRating?.(selected.value));
const categories = computed(() => guozhanCategories.filter(item => !item.unmaintained || showUnmaintainedGuozhan(settings.value)));
const sections = computed(() => {
  if (!roster.value) return [];
  const { characters, membership } = roster.value;
  const current = category.value;
  const ids = Object.keys(characters).filter(id => {
    const info = characters[id];
    if (!guozhanRosterCharacterVisible(info, id)) return false;
    if (current.followers) return id.startsWith("gz_shibing_");
    return !info.isUnseen && !id.startsWith("gz_shibing");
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
  })).filter(section => section.ids.length);
});

const controls = computed(() => {
  const config = settings.value;
  return [
    { label: "势力", field: "factions", items: guozhanFactions.map(key => ({
      key, label: translate(key), enabled: guozhanFactionEnabled(config, key, deckMode.value),
    })) },
    { label: "分包", field: "packs", items: guozhanExpansionSwitches.map(([label, key]) => ({
      key, label, enabled: guozhanPackEnabled(config, key, deckMode.value),
    })) },
    { label: "特殊规则", field: "", items: [
      { key: "jun", label: "君主", enabled: config.jun === true },
      { key: "wild", label: "野心家", enabled: config.wild === true },
      { key: "jilinqianyi", label: "戢鳞潜翼", enabled: config.jilinqianyi === true },
      { key: "commanders", label: "启用统领", enabled: guozhanCommandersEnabled(config) },
    ] },
  ];
});

function toggleSettings() {
  selected.value = null;
  configuring.value = !configuring.value;
}

function saveOption(field: string, key: string, value: boolean) {
  if (blocked(key)) return;
  let config = settings.value;
  // 直接点亮晋势力时一并开启必需的晋标准包。禁用该包时仍由将池规则统一拦截。
  if (key === "jin" && value) config = { ...config, packs: { ...config.packs, guozhan_hanjin_jin: true } };
  settings.value = field ? { ...config, [field]: { ...config[field], [key]: value } } : { ...config, [key]: value };
  game.saveConfig(guozhanPoolConfigKey(false), settings.value);
}

function factions(id: string) {
  return guozhanCharacterFactions(roster.value!.characters[id]).map(translate).join(" / ");
}

function packKey(id: string) {
  return category.value.standard ? "guozhan_default" : roster.value!.membership[id] || "guozhan_other";
}

function packLabel(id: string) {
  return guozhanExpansionSwitches.find(([, key]) => key === packKey(id))?.[0] || "启用分包";
}

function packEnabled(id: string) {
  return guozhanPackEnabled(settings.value, packKey(id), deckMode.value);
}

function togglePack(id: string) {
  saveOption("packs", packKey(id), !packEnabled(id));
}

function available(id: string) {
  return !banned.value.includes(id) && guozhanCharacterEnabled(settings.value, id, roster.value!.characters[id], packKey(id), deckMode.value);
}

function status(id: string) {
  if (blocked(id)) return "需应变";
  if (banned.value.includes(id)) return "已禁用";
  if (!packEnabled(id)) return "分包关";
  if (available(id)) return "已启用";
  if (id.startsWith("gz_jun_") && !settings.value.jun) return "君主关";
  if (roster.value!.characters[id].group === "ye" && !settings.value.wild) return "野心关";
  return "势力关";
}

function toggleCharacter(id: string) {
  if (blocked(id)) return;
  banned.value = banned.value.includes(id) ? banned.value.filter(name => name !== id) : [...banned.value, id];
  game.saveConfig("guozhan_banned", banned.value);
}

async function open() {
  configuring.value = false;
  banned.value = lib.config.guozhan_banned || [];
  settings.value = readGuozhanPoolSettings(false);
  deckMode.value = lib.config.mode_config.guozhan?.guozhan_mode || "normal";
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
    const { default: mode, getCommanderInfo } = await import(/* @vite-ignore */ url);
    roster.value = {
      commanderInfo: getCommanderInfo,
      getRating: mode.get.guozhanRating,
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
  saveOption("", "showUnmaintained", (event.target as HTMLInputElement).checked);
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
  width: min(60rem, calc(100vw - 20px));
  height: min(45rem, calc(100dvh - 20px));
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
.roster-summary { position: static; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; }
.roster-summary small { color: #dfc597; }
.roster-filter { display: flex; align-items: center; gap: 5px; align-self: flex-start; cursor: pointer; }
.roster-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
}
.profile, .identity-row, .abilities, .retinue div, .dimensions { position: static; }
.profile {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 36%;
  grid-template-rows: auto 1fr;
  gap: 10px 20px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.identity-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.identity-row h3 { font-size: 18px; }
.portrait {
  grid-column: 2;
  grid-row: 1 / 3;
  position: sticky;
  top: 0;
  width: 100%;
  max-height: calc(100dvh - 110px);
  object-fit: contain;
  object-position: top;
  border-radius: 8px;
}
.commander {
  padding: 1px 6px;
  background: #853d27;
  border: 1px solid #d69959;
  border-radius: 4px;
  font-size: 13px;
  color: #ffedbe;
}
.roster-grid [data-character] { position: relative; }
.roster-grid .commander { position: absolute; top: 3px; left: 3px; z-index: 1; }
.retinue, .rating { margin-top: 14px; border-top: 1px solid #745738; padding-top: 8px; }
.retinue img { width: 48px; height: 58px; object-fit: cover; object-position: top; border-radius: 4px; }
.retinue h4, .retinue b, .rating strong { color: #f3d297; }
.retinue b { margin-inline-end: 1em; }
.rating strong { font-size: 20px; }
.rating-info summary { display: block; cursor: pointer; }
.rating-info h4 span { color: #dfc597; }
.rating-info p { margin: 4px 0 8px; font-size: 14px; line-height: 1.55; }
.rating small { margin-inline-start: 1em; color: #dfc597; font-weight: normal; white-space: nowrap; }
.dimensions { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(146px, 100%), 1fr)); gap: 5px 14px; }
.dimensions span { display: grid; grid-template-columns: 4.5em minmax(0, 1fr) 2ch; gap: 6px; align-items: center; font-family: "shousha", sans-serif; font-size: 13px; white-space: nowrap; }
.dimensions meter { width: 100%; min-width: 0; }
.dimensions meter::-webkit-meter-bar { background: #504334; border: none; }
.dimensions meter::-webkit-meter-optimum-value { background: #d3aa69; }
.roster-section + .roster-section { margin-top: 12px; }
.roster-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(77px, 1fr));
  gap: 7px;
  list-style: none;
  margin: 5px 0 0;
  padding: 0;
}
.roster-grid [data-character] { display: flex; flex-direction: column; width: 100%; padding: 0; overflow: hidden; }
.roster-grid img { width: 100%; aspect-ratio: 5 / 6; object-fit: cover; object-position: top; }
.roster-grid span { align-self: center; padding: 4px; }
.roster-header h2 { margin-right: auto; font-size: 18px; }
.options { position: static; display: grid; grid-template-columns: repeat(auto-fit, minmax(124px, 1fr)); gap: 8px; margin-top: 6px; }
.roster-dialog [role="switch"] { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 4px 6px; background: #362e26; }
.roster-dialog [role="switch"]:disabled { opacity: .55; cursor: not-allowed; }
.roster-dialog [role="switch"]::before {
  content: ""; width: 24px; height: 14px; border-radius: 8px; flex: none;
  background: radial-gradient(circle at 7px center, #eee 5px, transparent 6px) #766c61;
}
.roster-dialog [aria-checked="true"]::before {
  background: radial-gradient(circle at 17px center, #fff 5px, transparent 6px) #428466;
}
.roster-grid li { display: flex; flex-direction: column; gap: 3px; }
.roster-grid [data-character] { flex: 1; }
.roster-grid small { align-self: center; color: #f3d297; margin: auto 0 4px; }
.roster-grid [role="switch"] { font-size: 12px; padding-inline: 2px; }
.roster-grid li:has([aria-checked="false"]) img { filter: grayscale(1); opacity: .55; }
@media (max-width: 540px), (max-height: 480px) {
  .roster-dialog { padding: 8px; }
  .roster-tabs { flex-wrap: nowrap; overflow-x: auto; white-space: nowrap; flex-shrink: 0; }
}
@media (max-width: 600px) {
  .profile { grid-template-columns: 42% 1fr; gap: 12px; }
  .portrait { position: static; grid-area: 1 / 1; max-height: 40dvh; }
  .identity-row { align-content: center; flex-direction: column; align-items: flex-start; justify-content: center; }
  .abilities { grid-column: 1 / -1; }
  .roster-header { gap: 5px; }
  .roster-header button { padding-inline: 6px; flex-shrink: 0; }
  .roster-header h2 { font-size: 16px; }
}
@media (max-width: 370px) {
  .roster-header h2 { position: absolute; width: 1px; overflow: hidden; clip-path: inset(50%); }
  .roster-header button:last-child { margin-left: auto; }
}
</style>
