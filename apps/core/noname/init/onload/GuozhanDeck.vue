<template>
  <dialog ref="dialog" class="deck-panel" aria-labelledby="deck-title" @touchstart.stop @touchmove.stop @wheel.stop>
    <header><h2 id="deck-title">国战牌堆</h2><button type="button" @click="dialog?.close()">关闭</button></header>
    <fieldset>
      <legend>选择牌堆</legend>
      <label><input type="radio" name="deck" value="normal" :checked="mode !== 'hanjin'" @change="saveMode('normal')" /> 原版牌堆（势备）</label>
      <label><input type="radio" name="deck" value="hanjin" :checked="mode === 'hanjin'" @change="saveMode('hanjin')" /> 汉晋应变</label>
    </fieldset>
    <template v-if="mode === 'hanjin'">
      <label class="adapt"><input type="checkbox" :checked="settings.hanjinAdaptation !== false" @change="changeAdaptation" /> 启用应变</label>
      <p class="note">关闭应变时，移除应变效果和铜雀，仍保留合纵。君主装备在势力被禁用或装备开关关闭时替换为普通牌。</p>
      <h3>君主装备</h3>
      <div class="deck-grid">
        <label v-for="([key, card]) in equips" :key="key" class="equip">
          <input type="checkbox" :disabled="card.faction === 'jin'" :checked="card.faction !== 'jin' && settings.hanjinLordDisabled?.[key] !== true" @change="changeEquip(key, $event)" />
          <span><strong>{{ card.label }}</strong> <small>{{ factionNames[card.faction] }}</small><br><small>{{ suitNames[card.suit] }}{{ ranks[card.number] || card.number }} · 关闭：{{ card.replacementLabel }}</small></span>
        </label>
      </div>
    </template>
  </dialog>
</template>
<script setup lang="ts">
import { ref } from "vue";
import { game, lib } from "noname";
import { hanjinLordEquipment } from "../../../mode/guozhan/src/info/hanjinPile.js";
import { guozhanPoolConfigKey, readGuozhanPoolSettings } from "../../../mode/guozhan/src/pool.js";
const dialog = ref<HTMLDialogElement>();
const mode = ref("normal");
const settings = ref<any>({});
const factionNames: Record<string,string> = { han:"汉",wei:"魏",shu:"蜀",wu:"吴",qun:"群",jin:"晋（未开放）",wild:"野心家" };
const suitNames: Record<string,string> = { spade:"♠",heart:"♥",club:"♣",diamond:"♦" };
const ranks: Record<number,string> = {1:"A",11:"J",12:"Q",13:"K"};
const equips = Object.entries(hanjinLordEquipment);
function open(){
  mode.value = lib.config.mode_config.guozhan?.guozhan_mode || "normal";
  settings.value = { ...readGuozhanPoolSettings(false) };
  dialog.value?.showModal();
}
defineExpose({open});
function saveMode(value:string){
  mode.value=value;
  game.saveConfig("guozhan_mode",value,"guozhan");
  game.saveConfig("connect_guozhan_mode",value,"guozhan");
}
function saveSettings(patch:any){
  for(const online of [false,true]){
    const current=readGuozhanPoolSettings(online);
    const next={...current,...patch};
    if(patch.hanjinLordDisabled) next.hanjinLordDisabled={...current.hanjinLordDisabled,...patch.hanjinLordDisabled};
    game.saveConfig(guozhanPoolConfigKey(online),next);
    if(!online)settings.value=next;
  }
}
function changeAdaptation(event:Event){saveSettings({hanjinAdaptation:(event.target as HTMLInputElement).checked});}
function changeEquip(key:string,event:Event){saveSettings({hanjinLordDisabled:{[key]:!(event.target as HTMLInputElement).checked}});}
</script>
<style scoped>
.deck-panel{box-sizing:border-box;width:min(760px,94vw);max-height:88vh;overflow:auto;border:1px solid #83735b;border-radius:12px;background:#242523;color:#f5efe3;padding:18px;font:16px/1.5 system-ui,sans-serif;white-space:normal;z-index:1000}
.deck-panel::backdrop{background:#000a}
header{display:flex;align-items:center;justify-content:space-between;gap:10px}
h2,h3{margin:0 0 12px}
button{border:1px solid #9c8a6b;border-radius:6px;background:#39372e;color:inherit;padding:6px 14px;cursor:pointer}
fieldset{border:1px solid #6c6557;border-radius:7px;display:grid;gap:10px;margin-bottom:15px}
label{cursor:pointer;display:flex;align-items:center;gap:9px}
input{accent-color:#ba9857;width:18px;height:18px;flex:none}
.note,small{color:#cec3aa}
.deck-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}
.equip{padding:10px;border:1px solid #655c4c;border-radius:7px}
</style>
