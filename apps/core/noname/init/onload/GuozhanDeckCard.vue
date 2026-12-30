<template>
  <span ref="host" class="deck-art" :class="{ oblong }" aria-hidden="true"></span>
</template>

<script setup lang="ts">
import { ref, watchEffect } from "vue";
import { game, lib, ui } from "noname";

const props = defineProps<{ tuple: any[]; catalog: any }>();
const host = ref<HTMLElement>();
const oblong = lib.config.cardshape === "oblong" && ["mobile", "long2", "nova", "long"].includes(game.layout);

watchEffect(() => {
  if (!host.value || !props.catalog?.cards[props.tuple[2]]) return;
  const tuple = props.tuple;
  host.value.replaceChildren();
  const node = ui.create.card(undefined, "noclick", true);
  host.value.appendChild(node);
  // Render an actual Card without init(): no id, global skills, game pile or
  // card-tag registration. The catalog comes from the unopened mode/packs.
  node.name = tuple[2];
  node.suit = tuple[0];
  node.number = tuple[1];
  node.$init(tuple, props.catalog);
});
</script>

<style scoped>
.deck-art { display: inline-flex; position: relative; flex: none; align-items: center; justify-content: center; }
.deck-art :deep(.card) { margin: 0; transition: none; flex: none; }
.deck-art :deep(.card > .intro) { display: none; }
.deck-art.oblong :deep(.card) { height: 120px; }
.deck-art.oblong :deep(.card:not(.complete-face) > .image) { height: 110px; top: 8px; background-position-x: -3px; }
</style>
