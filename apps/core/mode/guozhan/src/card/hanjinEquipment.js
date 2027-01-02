import { lib, game, get, ui, _status } from "noname";

const id = name => "gz_hj_" + name;
const friend = (a,b) => a===b || (!a.isUnseen(2)&&!b.isUnseen(2)&&a.isFriendOf(b));
const present = p => p.isIn()&&!p.hasSkill("diaohulishan");
const size = p => p.isMajor()?1:p.isMinor()?-1:0;
const equip = (p,name) => p.getEquips(id(name))[0];
const suits = ["spade","heart","club","diamond"];
const hasSuit = (p,s) => p.countCards("h",c=>get.suit(c,p)===s)>0;
const mounts = p => p.getCards("e").filter(c=>get.subtypes(c).some(t=>["equip3","equip4"].includes(t))).length;
export const isHanjinGujun = p => !p.isUnseen(2)&&present(p)&&!game.hasPlayer(other=>other!==p&&present(other)&&friend(p,other));
const ignoreTimes = (card,p) => card.name==="sha"&&get.cardtag(card,"yingbian_ignore")&&(isHanjinGujun(p)||p.hasSkillTag("forceYingbian")||(p.hasSkill("tongque_skill")&&!p.getHistory("useCard",e=>get.is.yingbianConditional(e.card)).length));
const specs = {
 dragon_phoenix:["飞龙夺凤","equip1",2,"指定杀的目标后，可令其弃一张牌；以杀令目标濒死时，可获得其一张手牌。"],
 sihai_liuqian:["四海流钱","equip5",0,"出牌阶段，可选一名距离大于1且至少有两张手牌或装备的角色，将此装备交给其并取得所选两张牌。"],
 luminous_pearl:["定澜夜明珠","equip5",0,"每个出牌阶段一次，弃置不超过体力上限张牌，摸等量牌。"],
 liulongcanjia:["六龙骖驾","equip6",0,"同时占据两种坐骑栏；距离修正为±X，X为同势力在场角色装备区的坐骑牌数之和。"],
 linxiao_yuyu:["临筱玉舆","equip6",0,"进入装备区，或从装备区移入非装备区后，当前回合角色摸一张牌；若有坐骑被替换则改为回复1点体力。"],
 feiyun_gaihai:["飞云盖海","equip6",0,"双坐骑，未横置时至其他角色距离-2；横置时改为其他角色至你的距离+2。"],
 jinxiu_zhengpao:["锦绣征袍","equip2",0,"被他人伤害牌指定且手中无该花色时，可展示手牌并获得来牌；若随后集齐四种花色，此牌对你无效。"],
 xuehai_mowangzun:["血海魔王樽","equip5",0,"需要使用酒时，可依次请求同势力角色打出黑桃牌协助。脱离濒死时，将此装备交给伤害来源。"],
 peace_spell:["太平要术","equip2",0,"防止属性伤害；手牌上限增加同势力角色数；失去此装备后摸两张牌，若体力大于1再失去1点。"],
 shenshou_sizhao:["神授思召","equip1",2,"本回合进入装备区时，使用牌无距离限制且跳过弃牌阶段；否则可从装备区合纵。"],
 zhoujun_lingbingyin:["州郡领兵印","equip5",0,"进入装备区时，同大小势力类别的其他角色可交一张牌；准备阶段调整摸牌量、出杀次数和手牌上限，一项最多+2，另两项共减等量。"],
 xuwang_zhimian:["虚妄之冕","equip5",0,"摸牌阶段多摸两张牌，手牌上限减一。"],
 zouyu_fan:["驺虞幡","equip2",0,"回合外每回合一次，可视为使用或打出杀、闪；本回合下一次受伤后失去1体力并弃置此装备。"],
};
export const hanjinCards=Object.fromEntries(Object.entries(specs).map(([name,[label,subtype,range]])=>{
 const card={fullskin:true,audio:false,type:"equip",subtype,mode:["guozhan"],skills:[id(name)+"_skill"],ai:{equipValue:6}};
 if(range)card.distance={attackFrom:1-range};
 if(subtype==="equip6")card.subtypes=["equip3","equip4"];
 if(name==="peace_spell"){card.loseDelay=false;card.onLose=function(){player.addTempSkill("gz_hj_peace_lost");};}
 return [id(name),card];
}));
export const hanjinTranslations={yingbian_gujun_tag:"孤军",yingbian_ignore_tag:"(无视次数)",gz_hj_seal_adjust:"州郡领兵印",gz_hj_shenshou_active:"神授思召",gz_hj_zouyu_pending:"驺虞幡"};
for(const [key,[name,,,info]] of Object.entries(specs)){
 hanjinTranslations[id(key)]=name;hanjinTranslations[id(key)+"_info"]=info;
 hanjinTranslations[id(key)+"_skill"]=name;hanjinTranslations[id(key)+"_skill_info"]=info;
}
const lord=o=>({equipSkill:true,...o});
export const adjustments=(hand,slash)=>{
 const a=[];for(let d=-2;d<=2;d++)for(let s=-2;s<=2;s++){const h=-d-s;if(h>=-2&&h<=2&&slash+s>=0&&hand+h>=0&&[d,s,h].filter(x=>x>0).length===1)a.push([d,s,h]);}return a;
};
export const hanjinSkills={
 gz_hj_dragon_phoenix_skill:lord({
  trigger:{player:"useCardToPlayered",global:"dying"},
  filter(e,p,n){if(n==="dying"){const d=e.getParent("damage");return d?.source===p&&d.card?.name==="sha"&&e.player.countCards("h");}return e.card?.name==="sha"&&e.target.countCards("he");},
  check(e,p){return get.attitude(p,e.target||e.player)<0;},
  async content(e,t,p){if(e.triggername==="dying")await p.gainPlayerCard(t.player,"h",true);else await t.target.chooseToDiscard("he",true);}
 }),
 gz_hj_sihai_liuqian_skill:lord({
  enable:"phaseUse",filter(e,p){return !!equip(p,"sihai_liuqian")&&game.hasPlayer(t=>t!==p&&present(t)&&get.distance(p,t)>1&&t.countGainableCards(p,"he")>=2);},
  filterTarget(c,p,t){return t!==p&&present(t)&&get.distance(p,t)>1&&t.countGainableCards(p,"he")>=2;},
  async content(e,t,p){const x=e.target,c=equip(p,"sihai_liuqian");if(!c||!x.isIn())return;const cards=await p.choosePlayerCard(x,"he",2,true).set("filterButton",b=>lib.filter.canBeGained(b.link,get.player(),_status.event.target)).forResult("links");if(cards?.length!==2||!p.getCards("e").includes(c)||cards.some(k=>!x.getCards("he").includes(k)))return;await p.swapHandcards(x,[c],cards);},
  ai:{order:8,result:{target:-1.5,player:1}}
 }),
 gz_hj_luminous_pearl_skill:lord({
  enable:"phaseUse",usable:1,position:"he",selectCard(){return [1,Math.max(1,_status.event.player.maxHp)];},
  filterCard(c,p){return lib.filter.cardDiscardable(c,p,"gz_hj_luminous_pearl_skill");},check(c){return 6-get.value(c);},
  async content(e,t,p){await p.draw(e.cards.length);},ai:{order:8,result:{player:1}}
 }),
 gz_hj_liulongcanjia_skill:lord({mod:{
  globalFrom(from,to,d){return d-game.filterPlayer(p=>present(p)&&friend(from,p)).reduce((n,p)=>n+mounts(p),0);},
  globalTo(from,to,d){return d+game.filterPlayer(p=>present(p)&&friend(to,p)).reduce((n,p)=>n+mounts(p),0);}
 }}),
 gz_hj_feiyun_gaihai_skill:lord({mod:{globalFrom(from,to,d){if(!from.isLinked())return d-2;},globalTo(from,to,d){if(to.isLinked())return d+2;}}}),
 gz_hj_linxiao_yuyu_skill:lord({}),
 _gz_hj_linxiao_moves:{
  ruleSkill:true,charlotte:true,forced:true,popup:false,trigger:{global:["equipAfter","loseAfter","gainAfter","loseAsyncAfter","addJudgeAfter","addToExpansionAfter"]},
  filter(e){return ["hanjin","hanjin_shibei"].includes(_status.mode)&&_status.currentPhase?.isIn()&&((e.name==="equip"&&e.vcards?.some(c=>c.name===id("linxiao_yuyu")))||game.hasPlayer(p=>e.getl?.(p)?.es?.some(c=>c.name===id("linxiao_yuyu"))));},
  async content(e,t){const p=_status.currentPhase,swapped=t.swapEquip===true||t.swapped===true;if(swapped)await p.recover();else await p.draw();}
 },
 gz_hj_jinxiu_zhengpao_skill:lord({
  deferEquipEffect:true,
  trigger:{target:"useCardToTargeted"},filter(e,p){const s=get.suit(e.card,e.player);return e.player!==p&&get.tag(e.card,"damage")&&suits.includes(s)&&!hasSuit(p,s)&&e.cards?.some(c=>["o","d"].includes(get.position(c,true)));},
  check(e,p){return get.effect(p,e.card,e.player,p)<0;},async content(e,t,p){
   if(p.countCards("h"))await p.showCards(p.getCards("h"));
   const cs=t.cards.filter(c=>["o","d"].includes(get.position(c,true)));
   if(!cs.length)return;
   const gain=p.gain(cs,"gain2");
   await gain;
   const excluded=t.getParent().excluded;
   const immune=suits.every(s=>hasSuit(p,s))&&!excluded.includes(p);
   if(immune)excluded.add(p);
   if(immune||p.getHistory("gain").includes(gain))p.tryResolvedEquipEffect(e.name);
  }
 }),
 gz_hj_peace_spell_skill:lord({
  deferEquipEffect:true,
  mod:{maxHandcard(p,n){return n+game.countPlayer(q=>present(q)&&friend(p,q));}},
  trigger:{player:"damageBegin4"},forced:true,filter(e,p){return !!e.nature&&!p.hasSkillTag("unequip2")&&!e.source?.hasSkillTag("unequip",false,{target:p,card:e.card,name:e.card?.name});},
  content(){trigger.cancel();player.tryResolvedEquipEffect(event.name);},ai:{nofire:true,nothunder:true}
 }),
 gz_hj_peace_lost:{charlotte:true,forced:true,popup:false,trigger:{player:"loseAfter",global:["equipAfter","gainAfter","loseAsyncAfter","addJudgeAfter","addToExpansionAfter"]},filter(e,p){return e.getl?.(p)?.es?.some(c=>c.name===id("peace_spell"));},async content(e,t,p){p.removeSkill("gz_hj_peace_lost");await p.draw(2);if(p.hp>1)await p.loseHp();}},
 gz_hj_shenshou_sizhao_skill:lord({
  trigger:{player:"equipAfter"},forced:true,filter(e){return e.vcards?.some(c=>c.name===id("shenshou_sizhao"));},
  content(){player.addTempSkill("gz_hj_shenshou_active",{global:"phaseAfter"});},

 }),
 gz_hj_shenshou_active:{charlotte:true,mod:{targetInRange(c,p,t){if(equip(p,"shenshou_sizhao"))return true;}},trigger:{player:"phaseDiscardBefore"},forced:true,popup:false,filter(e,p){return !!equip(p,"shenshou_sizhao");},content(){trigger.cancel();}},
 gz_hj_zhoujun_lingbingyin_skill:lord({
  trigger:{player:["equipAfter","phaseZhunbeiBegin"]},forced:true,filter(e,p,n){return n==="equipAfter"?e.vcards?.some(c=>c.name===id("zhoujun_lingbingyin")):adjustments(p.getHandcardLimit(),p.getCardUsable("sha",true)).length>0;},
  async content(e,t,p){
   if(e.triggername==="equipAfter"){for(const q of game.filterPlayer(q=>q!==p&&present(q)&&size(p)!==0&&size(q)===size(p)&&q.countCards("he")).sortBySeat(p))if(p.isIn()&&q.isIn())await q.chooseToGive(p,"he",1,"州郡领兵印：可以交给对方一张牌").set("scoreSource", p).set("ai",card=>get.attitude(get.player(),get.event().scoreSource)>0?5-get.value(card):0);}
   else{const opts=adjustments(p.getHandcardLimit(),p.getCardUsable("sha",true)),labels=opts.map(([d,s,h])=>"摸牌 "+d+"，杀 "+s+"，手牌上限 "+h);const r=await p.chooseControl(...labels,"cancel2").set("prompt","州郡领兵印：调整本回合三项数值").set("scoreOptions",opts).set("ai",()=>{const scores=get.event().scoreOptions.map(([d,sl,h])=>2*d+sl*Math.min(2,get.player().countCards("h","sha"))+h);const best=Math.max(...scores);return best>0?scores.indexOf(best):get.event().scoreOptions.length;}).forResult("index");if(opts[r]){p.storage.gz_hj_seal_adjust=opts[r];p.addTempSkill("gz_hj_seal_adjust",{global:"phaseAfter"});}}
  }
 }),
 gz_hj_seal_adjust:{charlotte:true,onremove:true,mark:true,intro:{content:"本回合摸牌、出杀、手牌上限修正：$"},mod:{cardUsable(c,p,n){if(c.name==="sha")return Math.max(0,n+(p.storage.gz_hj_seal_adjust?.[1]||0));},maxHandcard(p,n){return Math.max(0,n+(p.storage.gz_hj_seal_adjust?.[2]||0));}},trigger:{player:"phaseDrawBegin2"},forced:true,popup:false,filter(e){return !e.numFixed;},content(){trigger.num=Math.max(0,trigger.num+(player.storage.gz_hj_seal_adjust?.[0]||0));}},
 gz_hj_xuwang_zhimian_skill:lord({mod:{maxHandcard(p,n){return Math.max(0,n-1);}},trigger:{player:"phaseDrawBegin2"},forced:true,filter(e){return !e.numFixed;},content(){trigger.num+=2;}}),
 gz_hj_xuehai_mowangzun_skill:lord({
  enable:"chooseToUse",viewAs:{name:"jiu",isCard:true},selectCard:-1,filterCard:()=>false,
  filter(e,p){return !e.hanjinWineDeclined&&game.hasPlayer(q=>present(q)&&friend(p,q)&&q.countCards("h"));},
  hiddenCard(p,name){return name==="jiu"&&game.hasPlayer(q=>present(q)&&friend(p,q)&&q.countCards("h"));},
  group:["gz_hj_xuehai_mowangzun_skill_pay","gz_hj_xuehai_mowangzun_skill_give"],
  ai:{save:true,order:()=>get.order({name:"jiu"}),result:{player:p=>lib.card.jiu.ai.result.target(p,p)}},
  subSkill:{give:{trigger:{player:"dyingAfter"},forced:true,
   filter(e,p){const s=e.source||e.getParent("damage")?.source;return !!equip(p,"xuehai_mowangzun")&&p.hp>0&&s?.isIn()&&s!==p;},
   async content(e,t,p){const s=t.source||t.getParent("damage")?.source,c=equip(p,"xuehai_mowangzun");if(c&&s?.isIn()&&s!==p)await p.give(c,s);}
  },pay:{trigger:{player:"useCardBegin"},forced:true,popup:false,filter(e){return e.skill==="gz_hj_xuehai_mowangzun_skill";},
   async content(e,t,p){
    for(const q of game.filterPlayer(q=>present(q)&&friend(p,q)).sortBySeat(p)){
     const r=await q.chooseToRespond("血海魔王樽：是否打出一张黑桃牌协助使用酒？",{suit:"spade"})
      .set("source",p).set("scoreSource", p).set("scoreQ", q).set("ai",card=>get.attitude(get.player(),get.event().scoreSource)>0?6-get.value(card):0).forResult();
     if(r?.bool)return;
    }
    t.getParent().set("hanjinWineDeclined",true);t.cancel();t.getParent().goto(0);
   }
  }}
 }),
 gz_hj_zouyu_fan_skill:lord({
  deferEquipEffect:true,
  enable:["chooseToUse","chooseToRespond"],
  filter(e,p){return _status.currentPhase!==p&&!p.hasSkill("gz_hj_zouyu_pending")&&["sha","shan"].some(name=>e.filterCard({name,isCard:true},p,e));},
  chooseButton:{
   dialog(e,p){return ui.create.dialog("驺虞幡",[["sha","shan"].filter(name=>e.filterCard({name,isCard:true},p,e)).map(name=>["基本","",name]),"vcard"],"hidden");},
   filter(button,p){const e=_status.event.getParent();return e.filterCard({name:button.link[2],isCard:true},p,e);},
   backup(links){return {viewAs:{name:links[0][2],isCard:true},filterCard:()=>false,selectCard:-1,
    async precontent(e,t,p){p.storage.gz_hj_zouyu_pending=p.getEquips("gz_hj_zouyu_fan")[0];p.addTempSkill("gz_hj_zouyu_pending",{global:"phaseAfter"});}
   };}
  },
  hiddenCard(p,name){return _status.currentPhase!==p&&!p.hasSkill("gz_hj_zouyu_pending")&&["sha","shan"].includes(name);},
  ai:{respondSha:true,respondShan:true,skillTagFilter(p){return _status.currentPhase!==p&&!p.hasSkill("gz_hj_zouyu_pending");}}
 }),
 gz_hj_zouyu_pending:{charlotte:true,onremove:true,trigger:{player:"damageEnd"},forced:true,filter(e,p){return !!p.storage.gz_hj_zouyu_pending;},async content(e,t,p){const c=p.storage.gz_hj_zouyu_pending;p.storage.gz_hj_zouyu_pending=null;await p.loseHp();if(p.getCards("e").includes(c))await p.discard(c);}},
 _gz_hj_yingbian_ignore:{ruleSkill:true,charlotte:true,mod:{cardUsable(c,p,n){if(_status.mode==="hanjin"&&get.guozhanPoolSettings().hanjinAdaptation!==false&&ignoreTimes(c,p))return Infinity;}}},
};
export function installHanjinAdaptation(){
 lib.yingbian.effect.set("hanjin_thunder", async (event, use) => {
  use.hanjinThunder = true;
 });
 lib.yingbian.effect.set("hanjin_strip", async (event, use, player) => {
  for (const target of use.targets) {
   if (target.countDiscardableCards(player, "e")) await player.discardPlayerCard(target, "e", true);
  }
 });
 lib.yingbian.condition.color.set("gujun","wood");
 lib.yingbian.condition.simple.set("gujun",e=>isHanjinGujun(e.player));
 lib.yingbian.effect.set("ignore",async (event,trigger,player)=>{if(trigger.addCount!==false){trigger.addCount=false;const stat=player.getStat().card;if(stat?.[trigger.card.name]>0)stat[trigger.card.name]--;}});
 lib.yingbian.prompt.set("ignore","此牌无视使用次数");
}

// Extend the existing action, not a second independently usable skill.
export function withHanjinLianheng(base){
 const transferable=(card,player)=>["hanjin","hanjin_shibei"].includes(_status.mode)&&get.position(card,true)==="e"&&card.name===id("shenshou_sizhao")&&!player.hasSkill("gz_hj_shenshou_active");
 return {...base,position:"he",filter(event,player){return base.filter(event,player)||player.getCards("e").some(card=>transferable(card,player));},
 filterCard(card,player){return get.position(card,true)==="h"?base.filterCard(card,player):transferable(card,player);}};
}
