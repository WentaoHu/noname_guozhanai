const wei={main:"gz_caocao",vice:"gz_xiahoudun",hp:4,maxHp:4};
const wu={main:"gz_sunquan",vice:"gz_ganning",hp:4,maxHp:4};
const shu={main:"gz_liubei",vice:"gz_zhangfei",hp:4,maxHp:4};

export const scenarios=[
 {name:"hanjin-deck: crown draw and hand limit",seed:31,
  players:[{...wei,equip:["gz_hj_xuwang_zhimian:club"]},wu],deck:["sha:club","shan:heart","tao:heart","sha:spade","shan:diamond"],
  action:{type:"phaseDraw",player:1},decisions:[],
  expect:{hand:["sha:club","shan:heart","tao:heart","sha:spade"],handLimit:3}},
 {name:"hanjin-deck: elemental immunity and armor loss",seed:32,
  players:[{...wei,equip:["gz_hj_peace_spell:heart"]},wu],deck:["sha:club","shan:heart","tao:heart"],
  action:{type:"sequence",player:1,plays:[{type:"damage",player:2,target:1,nature:"fire"},{type:"discardEquip",player:1}]},
  decisions:[],expect:{hp:3,hand:["sha:club","shan:heart"],equip:[]}},
 {name:"hanjin-deck: cloud mount changes both distance directions",seed:33,
  players:[{...wei,equip:["gz_hj_feiyun_gaihai:diamond"]},wu,shu,{main:"gz_huanggai",vice:"gz_luxun",hp:4,maxHp:4}],deck:["sha:club"],
  action:{type:"sequence",player:1,plays:[
   {type:"distance",target:3,amount:1},{type:"distance",player:3,target:1,amount:2},
   {type:"link",player:1},{type:"distance",target:3,amount:2},{type:"distance",player:3,target:1,amount:4}]},
  decisions:[],expect:{linked:true,equip:["gz_hj_feiyun_gaihai:diamond"]}},
 {name:"hanjin-deck: summons skips discard on equip turn",seed:34,
  players:[{...wei,hp:1,hand:["gz_hj_shenshou_sizhao:spade","sha:club","shan:heart","tao:heart"]},wu],
  deck:["sha:diamond"],action:{type:"sequence",player:1,plays:[
   {type:"useCard",card:"gz_hj_shenshou_sizhao",target:1},{type:"phaseDiscard"}]},
  decisions:[],expect:{hand:["sha:club","shan:heart","tao:heart"],equip:["gz_hj_shenshou_sizhao:spade"]}},
];
