import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHanjinPile, buildHanjinShibeiPile, hanjinBasePile, hanjinLordEquipment } from "../../apps/core/mode/guozhan/src/info/hanjinPile.js";
const all=["wei","shu","wu","qun","han","jin"];
test("印刷槽位、应变牌与君主装备数量",()=>{
 assert.equal(hanjinBasePile.length,162);
 assert.equal(Object.keys(hanjinLordEquipment).length,14);
 assert.equal(hanjinBasePile.filter(c=>c[4].some(t=>t.startsWith("yingbian_"))).length,35);
 assert.equal(hanjinBasePile.filter(c=>c[4].includes("lianheng")).length,12);
 const counts = new Map();
 for(const [s,n] of hanjinBasePile) counts.set(s+":"+n,(counts.get(s+":"+n)||0)+1);
 assert.equal(counts.size,52);
 assert.equal([...counts.values()].reduce((a,b)=>a+b,0),162);
});
test("禁晋时替换、野心家与汉EX可移除",()=>{
 const full=buildHanjinPile(all.filter(group=>group!=="jin"),true);
 assert.equal(full.length,162);
 assert.ok(full.some(c=>c[2]==="huxinjing"&&c[0]==="club"&&c[1]===1));
 assert.ok(full.some(c=>c[2]==="jueying"&&c[0]==="spade"&&c[1]===5));
 assert.ok(!full.some(c=>["gz_hj_zouyu_fan","gz_hj_linxiao_yuyu"].includes(c[2])));
 assert.equal(buildHanjinPile(all,false).length,161);
 assert.equal(buildHanjinPile(["wei","shu","wu","qun"],false).length,160);
});
test("所有装备单独关闭均执行正确替换",()=>{
 for(const [name,rule] of Object.entries(hanjinLordEquipment)){
  const before=buildHanjinPile(all,true);
  const after=buildHanjinPile(all,true,{hanjinLordDisabled:{[name]:true}});
  assert.equal(after.some(c=>c[2]===name),false,name);
  if(rule.replacement){
   assert.equal(after.length,before.length,name);
   assert.ok(after.some(c=>c[2]===rule.replacement&&c[0]===rule.suit&&c[1]===rule.number),name);
  }else assert.equal(after.length,before.length-1,name);
 }
});
test("所有最终势力组合及独立开关",()=>{
 for(let mask=0;mask<64;mask++){
  const active=all.filter((_,i)=>mask&(1<<i));
  const deck=buildHanjinPile(active,false);
  assert.equal(deck.length,160+Number(active.includes("han")));
  for(const [name,r] of Object.entries(hanjinLordEquipment)){
   assert.equal(deck.some(c=>c[2]===name),active.includes(r.faction),name);
  }
 }
});
test("关闭应变只删除铜雀与应变标签，合纵保留",()=>{
 const a=buildHanjinPile(all,true);
 const b=buildHanjinPile(all,true,{hanjinAdaptation:false});
 assert.equal(b.length,a.length-1);
 assert.ok(!b.some(c=>c[2]==="tongque"||c[4].some(t=>t.startsWith("yingbian_"))));
 assert.equal(a.filter(c=>c[4].includes("lianheng")).length,b.filter(c=>c[4].includes("lianheng")).length);
 b[0][4].push("tamper");assert.ok(!buildHanjinPile(all,true)[0][4].includes("tamper"));
});

import { resolveHanjinCardArt } from "../../apps/core/mode/guozhan/src/info/hanjinCardArt.js";
import { existsSync } from "node:fs";
test("汉晋势备始终关闭应变、替换晋装备且保留合纵",()=>{
 for(let mask=0;mask<64;mask++){
  const active=all.filter((_,i)=>mask&(1<<i));
  for(const wild of [false,true]){
   const settings={hanjinAdaptation:true,hanjinLordDisabled:{gz_hj_dragon_phoenix:true}};
   const actual=buildHanjinShibeiPile(active,wild,settings);
   assert.deepEqual(actual,buildHanjinPile(active.filter(f=>f!=="jin"),wild,{...settings,hanjinAdaptation:false}));
   assert.ok(actual.every(c=>c[2]!=="tongque"&&!c[4].some(t=>t.startsWith("yingbian_"))));
  }
 }
});
test("两套汉晋牌堆的完整牌面与原生插画均有对应素材",()=>{
 const nativeArt=new Set(["jiu","sha","tao","chiling","gz_hj_xuehai_mowangzun"]);
 const cards=[...hanjinBasePile,...buildHanjinPile([],false)];
 for(const [, , name,nature,tags] of cards){
  const fullFace=resolveHanjinCardArt(name,nature,tags);
  assert.equal(Boolean(fullFace),!nativeArt.has(name),name);
  const path=fullFace??`image/card/${name}.png`;
  assert.ok(existsSync(new URL("../../apps/core/"+path,import.meta.url)),path);
 }
 assert.notEqual(resolveHanjinCardArt("wuxie",null,["guo"]),resolveHanjinCardArt("wuxie"));
});
