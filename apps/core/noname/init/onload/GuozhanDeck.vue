<template>
  <dialog ref="dialog" class="deck-panel" aria-labelledby="deck-title" @touchstart.stop @touchmove.stop @wheel.stop>
    <header class="deck-header">
      <h2 id="deck-title">国战牌堆</h2>
      <button type="button" @click="dialog?.close()">关闭</button>
    </header>
    <nav class="deck-select" aria-label="选择牌堆">
      <button type="button" :aria-pressed="mode === 'normal'" @click="saveMode('normal')">原版</button>
      <button type="button" :aria-pressed="mode === 'hanjin_shibei'" @click="saveMode('hanjin_shibei')">汉晋势备</button>
      <button type="button" :aria-pressed="mode === 'hanjin'" @click="saveMode('hanjin')">汉晋应变</button>
    </nav>
    <p v-if="mode !== 'normal' && !isNewDeck" class="note">当前为高级菜单的其他牌堆配置，此处展示原版。点击原版可切换。</p>
    <section v-if="mode === 'hanjin'" class="deck-options">
      <label class="adapt"><input type="checkbox" :checked="settings.hanjinAdaptation !== false" @change="changeAdaptation" /> 启用应变</label>
      <small>关闭应变时移除铜雀及应变效果，保留合纵。势力禁用或关闭君主装备时使用替代牌。</small>
    </section>
    <small v-else-if="mode === 'hanjin_shibei'">汉晋势备永久关闭应变，不加入铜雀，保留合纵与君主装备。</small>
    <nav class="view-switch" aria-label="牌堆视图">
      <button type="button" :aria-pressed="view === 'cards'" @click="view = 'cards'">牌面 · {{ pile.length }} 张</button>
      <button v-if="isNewDeck" type="button" :aria-pressed="view === 'lords'" @click="view = 'lords'">君主装备 · {{ activeLords }}/{{ equips.length }}</button>
    </nav>
    <p v-if="loading" role="status">正在加载牌面…</p>
    <p v-else-if="!catalog" role="alert">牌面加载失败。<button type="button" @click="loadCatalog">重试</button></p>
    <section v-else-if="view === 'cards'" class="deck-scroll">
      <p v-if="isNewDeck && activeFactions.length > 4" class="note">预览包含当前所有已启用势力；开局随机禁用多余势力后，会按该局势力替换君主装备。</p>
      <nav class="deck-filters" aria-label="卡牌类别">
        <button v-for="filter in filters" :key="filter.id" type="button" :aria-pressed="category === filter.id" @click="category = filter.id">{{ filter.label }} {{ filter.count }}</button>
      </nav>
      <section v-if="selected" class="deck-detail" aria-live="polite">
        <GuozhanDeckCard :tuple="selected" :catalog="artCatalog" />
        <section class="detail-text">
          <strong>{{ cardName(selected) }} · {{ cardPoint(selected) }}</strong>
          <small v-if="selected[4]?.length">{{ selected[4].map((tag: string) => translated(tag + '_tag')).join(' ') }}</small>
          <p>{{ cardDescription(selected) }}</p>
        </section>
        <button type="button" aria-label="关闭卡牌说明" @click="selected = undefined">×</button>
      </section>
      <section class="card-gallery" aria-label="实际牌堆牌面">
        <button v-for="entry in visibleCards" :key="entry.key" class="card-tile" type="button" :aria-label="cardName(entry.card) + ' ' + cardPoint(entry.card)" @click="selected = entry.card">
          <GuozhanDeckCard :tuple="entry.card" :catalog="artCatalog" />
          <span class="card-caption">{{ cardName(entry.card) }}</span>
        </button>
      </section>
    </section>
    <section v-else class="deck-scroll">
      <p class="note">开关保留你的装备偏好；未启用势力的装备在本次预览中自动替换或移出。</p>
      <section class="lord-grid" aria-label="君主装备开关">
        <label v-for="([key, card]) in equips" :key="key" class="equip" :class="{ inactive: !lordInPile(key) }">
          <GuozhanDeckCard :tuple="[card.suit, card.number, key, null, []]" :catalog="artCatalog" />
          <section class="equip-text">
            <span class="equip-title"><input type="checkbox" :checked="settings.hanjinLordDisabled?.[key] !== true" @change="changeEquip(key, $event)" /><strong>{{ card.label }}</strong></span>
            <small>{{ factionNames[card.faction] }} · {{ suitNames[card.suit] }}{{ ranks[card.number] || card.number }}</small>
            <small :class="{ included: lordInPile(key) }">{{ lordInPile(key) ? '预览中启用' : '预览中未加入' }}</small>
            <small>关闭：{{ card.replacementLabel }}</small>
          </section>
        </label>
      </section>
    </section>
  </dialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";
import { game, get, lib, _status } from "noname";
import { importCardPack } from "../import.ts";
import { buildGuozhanHanjinDeck, buildHanjinPile, hanjinLordEquipment, isHanjinDeck } from "../../../mode/guozhan/src/info/hanjinPile.js";
import { normal } from "../../../mode/guozhan/src/info/pile.js";
import { guozhanFactionEnabled, guozhanFactions, guozhanPoolConfigKey, readGuozhanPoolSettings } from "../../../mode/guozhan/src/pool.js";
import GuozhanDeckCard from "./GuozhanDeckCard.vue";

const emit = defineEmits(["change"]);
const dialog = ref<HTMLDialogElement>();
const mode = ref("normal");
const view = ref("cards");
const category = ref("all");
const settings = ref<any>({});
const selected = shallowRef<any[]>();
const catalog = shallowRef<{ cards: Record<string, any>; translations: Record<string, string>; hanjinArt: boolean }>();
const loading = ref(false);
const isNewDeck = computed(() => isHanjinDeck(mode.value));
const artCatalog = computed(() => catalog.value ? {...catalog.value, hanjinArt: isNewDeck.value} : undefined);
const factionNames: Record<string,string> = { han:"汉",wei:"魏",shu:"蜀",wu:"吴",qun:"群",jin:"晋",wild:"野心家" };
const suitNames: Record<string,string> = { spade:"♠",heart:"♥",club:"♣",diamond:"♦" };
const ranks: Record<number,string> = {1:"A",11:"J",12:"Q",13:"K"};
const equips = Object.entries(hanjinLordEquipment);
const activeFactions = computed(() => guozhanFactions.filter(faction => guozhanFactionEnabled(settings.value, faction, mode.value)));
const pile = computed<any[][]>(() => isNewDeck.value
  ? buildGuozhanHanjinDeck(mode.value, activeFactions.value, settings.value.wild === true, settings.value)
  : normal.filter(card => card[2] !== "jilinqianyi" || settings.value.jilinqianyi === true));
const lordInPile = (key: string) => pile.value.some(card => card[2] === key);
const activeLords = computed(() => equips.filter(([key]) => lordInPile(key)).length);
const translated = (key: string) => catalog.value?.translations[key] ?? lib.translate[key] ?? get.translation(key);
const cardName = (card: any[]) => card[2] === "sha" && card[3]
  ? (catalog.value?.translations["nature_" + card[3]] ?? lib.translate["nature_" + card[3]] ?? translated(card[3])) + translated("sha")
  : translated(card[2]);
const cardPoint = (card: any[]) => (suitNames[card[0]] || "") + (ranks[card[1]] || card[1]);
const cardDescription = (card: any[]) => {
  const key = card[2] + "_info";
  const text = catalog.value?.translations[isNewDeck.value ? key : key + "_guozhan"] ?? catalog.value?.translations[key] ?? lib.translate[key] ?? "";
  // Existing card descriptions sometimes contain presentation HTML.
  const node = document.createElement("template");
  node.innerHTML = text;
  return node.content.textContent || "";
};
const cardCategory = (card: any[]) => {
  const type = catalog.value?.cards[card[2]]?.type;
  return type === "delay" ? "trick" : ["basic", "trick", "equip"].includes(type) ? type : "other";
};
const filters = computed(() => [
  {id:"all",label:"全部",count:pile.value.length},
  ...[{id:"basic",label:"基本"},{id:"trick",label:"锦囊"},{id:"equip",label:"装备"},{id:"other",label:"其他"}]
    .map(filter => ({...filter,count:pile.value.filter(card => cardCategory(card) === filter.id).length}))
    .filter(filter => filter.count),
]);
const visibleCards = computed(() => pile.value
  .map((card, index) => ({card, key: mode.value + ":" + index + ":" + JSON.stringify(card)}))
  .filter(({card}) => category.value === "all" || cardCategory(card) === category.value)
  .sort((a,b) => cardCategory(a.card).localeCompare(cardCategory(b.card))
    || cardName(a.card).localeCompare(cardName(b.card), "zh-CN")
    || Object.keys(suitNames).indexOf(a.card[0]) - Object.keys(suitNames).indexOf(b.card[0])
    || a.card[1] - b.card[1]));

async function loadCatalog() {
  if (catalog.value || loading.value) return;
  loading.value = true;
  try {
    // The splash starts pack imports asynchronously. Await the same cached
    // modules, then take a read-only catalog rather than loading a game mode.
    const url = new URL("mode/guozhan/index.js", document.baseURI).href;
    const [{ default: guozhan }] = await Promise.all([
      import(/* @vite-ignore */ url),
      Promise.all(["standard", "extra", "guozhan", "yingbian"].map(pack => importCardPack(pack))),
    ]);
    await Promise.all(_status.importing?.card || []);
    const cards: Record<string, any> = { ...lib.card, ...guozhan.card };
    const translations: Record<string, string> = { ...lib.translate, ...guozhan.translate };
    for (const pack of Object.values(lib.imported.card || {}) as any[]) {
      for (const [key, value] of Object.entries(pack.card || {})) cards[key] ??= value;
      for (const [key, value] of Object.entries(pack.translate || {})) translations[key] ??= value as string;
    }
    const required = new Set([...normal, ...buildHanjinPile(guozhanFactions, true)].map(card => card[2]));
    for (const [, rule] of equips) if (rule.replacement) required.add(rule.replacement);
    const missing = [...required].filter(key => !cards[key]);
    if (missing.length) throw new Error("Missing card definitions: " + missing.join(", "));
    catalog.value = { cards, translations, hanjinArt: true };
  } catch (error) {
    console.error("Could not load guozhan card catalog", error);
  } finally {
    loading.value = false;
  }
}
function open() {
  mode.value = lib.config.mode_config.guozhan?.guozhan_mode || "normal";
  settings.value = { ...readGuozhanPoolSettings(false) };
  view.value = "cards";
  category.value = "all";
  selected.value = undefined;
  dialog.value?.showModal();
  void loadCatalog();
}
defineExpose({open});
function saveMode(value:string) {
  if (mode.value === value) return;
  mode.value = value;
  view.value = "cards";
  category.value = "all";
  selected.value = undefined;
  game.saveConfig("guozhan_mode",value,"guozhan");
  game.saveConfig("connect_guozhan_mode",value,"guozhan");
  emit("change");
}
function saveSettings(patch:any) {
  for(const online of [false,true]) {
    const current = readGuozhanPoolSettings(online);
    const next = {...current,...patch};
    if(patch.hanjinLordDisabled) next.hanjinLordDisabled = {...current.hanjinLordDisabled,...patch.hanjinLordDisabled};
    game.saveConfig(guozhanPoolConfigKey(online),next);
    if(!online) settings.value = next;
  }
  selected.value = undefined;
  emit("change");
}
function changeAdaptation(event:Event) { saveSettings({hanjinAdaptation:(event.target as HTMLInputElement).checked}); }
function changeEquip(key:string,event:Event) { saveSettings({hanjinLordDisabled:{[key]:!(event.target as HTMLInputElement).checked}}); }
</script>

<style scoped>
.deck-panel { box-sizing:border-box; width:min(1120px,96vw); max-height:92dvh; border:1px solid #83735b; border-radius:12px; background:#242523; color:#f5efe3; padding:18px; font:16px/1.45 system-ui,sans-serif; white-space:normal; z-index:1000; overflow:hidden; text-align:left; }
.deck-panel[open] { display:flex; flex-direction:column; gap:12px; }
.deck-panel::backdrop { background:#000a; }
.deck-header { display:flex; align-items:center; justify-content:space-between; gap:10px; }
h2 { margin:0; font-size:22px; }
button { border:1px solid #665e50; border-radius:7px; background:#39372e; color:inherit; min-height:34px; padding:6px 12px; cursor:pointer; font:inherit; }
button[aria-pressed="true"] { border-color:#b99b62; background:#665232; color:#fff5dd; }
button:focus-visible,input:focus-visible { outline:2px solid #d5bd86; outline-offset:2px; }
.deck-select,.view-switch,.deck-filters { display:flex; flex-wrap:wrap; gap:7px; }
.deck-options { display:flex; flex-wrap:wrap; align-items:center; gap:8px 16px; }
.adapt,.equip-title { display:flex; align-items:center; gap:8px; }
input { accent-color:#ba9857; width:18px; height:18px; flex:none; margin:0; }
.note,small { color:#cec3aa; font-size:13px; }
.note { margin:0 0 10px; }
.deck-scroll { overflow-y:auto; min-height:0; overscroll-behavior:contain; padding:2px 3px; touch-action:pan-y; }
.deck-filters { margin-bottom:12px; }
.card-gallery { display:grid; grid-template-columns:repeat(auto-fill,minmax(120px,1fr)); gap:10px 6px; align-items:start; }
.card-tile { display:flex; flex-direction:column; gap:5px; align-items:center; justify-content:flex-start; background:transparent; border:1px solid transparent; padding:5px 0; min-width:0; }
.card-tile:hover,.card-tile:focus-visible { border-color:#a58b5e; background:#353129; }
.card-caption { font-size:13px; color:#f2e6cb; text-align:center; overflow-wrap:anywhere; }
.deck-detail { position:sticky; top:0; z-index:5; display:flex; align-items:flex-start; gap:12px; background:#302c25; border:1px solid #827154; border-radius:8px; padding:10px; margin-bottom:12px; }
.detail-text { flex:1; min-width:0; }
.detail-text strong,.detail-text small { display:block; }
.detail-text p { margin:4px 0 0; font-size:14px; white-space:normal; }
.lord-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:9px; align-items:stretch; }
.equip { cursor:pointer; display:flex; align-items:center; gap:10px; padding:10px; border:1px solid #655c4c; border-radius:8px; min-width:0; background:#2d2c27; }
.equip.inactive { border-color:#4b473e; }
.equip-text { display:flex; flex-direction:column; flex:1; min-width:0; gap:3px; }
.equip-title { flex-wrap:wrap; }
.included { color:#c9d4a0; }
@media(max-width:560px) {
  .deck-panel { padding:10px; width:97vw; max-height:94dvh; gap:8px; }
  .card-gallery { grid-template-columns:repeat(auto-fill,minmax(112px,1fr)); gap:5px 2px; }
  .deck-select button { flex:1; }
  .deck-options small { flex-basis:100%; }
}
</style>
