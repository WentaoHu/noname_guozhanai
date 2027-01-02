import { defineComponent, ref, shallowRef, computed, openBlock, createElementBlock, withModifiers, createElementVNode, toDisplayString, unref, createCommentVNode, createTextVNode, Fragment, renderList, createVNode, normalizeClass } from "vue";
import "../../../noname.js";
import { importCardPack } from "../import.js";
import { isHanjinDeck, hanjinLordEquipment, buildGuozhanHanjinDeck, buildHanjinPile } from "../../../mode/guozhan/src/info/hanjinPile.js";
import { normal } from "../../../mode/guozhan/src/info/pile.js";
import { rosterFactionLabels, guozhanFactions, guozhanFactionEnabled, readGuozhanPoolSettings } from "../../../mode/guozhan/src/pool.js";
import GuozhanDeckCard from "./GuozhanDeckCard.vue.js";
import { lib } from "../../library/index.js";
import { get } from "../../get/index.js";
import { _status } from "../../status/index.js";
const _hoisted_1 = { class: "deck-header" };
const _hoisted_2 = { class: "deck-tools" };
const _hoisted_3 = {
  key: 0,
  class: "note"
};
const _hoisted_4 = {
  class: "view-switch",
  "aria-label": "牌堆视图"
};
const _hoisted_5 = ["aria-pressed"];
const _hoisted_6 = ["aria-pressed"];
const _hoisted_7 = {
  key: 1,
  role: "status"
};
const _hoisted_8 = {
  key: 2,
  role: "alert"
};
const _hoisted_9 = {
  key: 3,
  class: "deck-scroll"
};
const _hoisted_10 = {
  key: 0,
  class: "note"
};
const _hoisted_11 = {
  class: "deck-filters",
  "aria-label": "卡牌类别"
};
const _hoisted_12 = ["aria-pressed", "onClick"];
const _hoisted_13 = {
  key: 1,
  class: "deck-detail",
  "aria-live": "polite"
};
const _hoisted_14 = { class: "detail-text" };
const _hoisted_15 = { key: 0 };
const _hoisted_16 = {
  class: "card-gallery",
  "aria-label": "实际牌堆牌面"
};
const _hoisted_17 = ["aria-label", "onClick"];
const _hoisted_18 = { class: "card-caption" };
const _hoisted_19 = {
  key: 4,
  class: "deck-scroll"
};
const _hoisted_20 = {
  class: "lord-grid",
  "aria-label": "君主装备牌面"
};
const _hoisted_21 = { class: "equip-text" };
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "GuozhanDeck",
  emits: ["settings"],
  setup(__props, { expose: __expose, emit: __emit }) {
    const emit = __emit;
    const dialog = ref();
    const mode = ref("normal");
    const view = ref("cards");
    const category = ref("all");
    const settings = ref({});
    const selected = shallowRef();
    const catalog = shallowRef();
    const loading = ref(false);
    const isNewDeck = computed(() => isHanjinDeck(mode.value));
    const factionNames = { ...rosterFactionLabels, wild: "野心家" };
    const suitNames = { spade: "♠", heart: "♥", club: "♣", diamond: "♦" };
    const ranks = { 1: "A", 11: "J", 12: "Q", 13: "K" };
    const equips = Object.entries(hanjinLordEquipment);
    const activeFactions = computed(() => guozhanFactions.filter((faction) => guozhanFactionEnabled(settings.value, faction, mode.value)));
    const pile = computed(() => isNewDeck.value ? buildGuozhanHanjinDeck(mode.value, activeFactions.value, settings.value.wild === true, settings.value) : normal.filter((card) => card[2] !== "jilinqianyi" || settings.value.jilinqianyi === true));
    const lordInPile = (key) => pile.value.some((card) => card[2] === key);
    const activeLords = computed(() => equips.filter(([key]) => lordInPile(key)).length);
    const translated = (key) => catalog.value?.translations[key] ?? lib.translate[key] ?? get.translation(key);
    const cardName = (card) => card[2] === "sha" && card[3] ? (catalog.value?.translations["nature_" + card[3]] ?? lib.translate["nature_" + card[3]] ?? translated(card[3])) + translated("sha") : translated(card[2]);
    const cardPoint = (card) => (suitNames[card[0]] || "") + (ranks[card[1]] || card[1]);
    const cardDescription = (card) => {
      const key = card[2] + "_info";
      const text = catalog.value?.translations[isNewDeck.value ? key : key + "_guozhan"] ?? catalog.value?.translations[key] ?? lib.translate[key] ?? "";
      const node = document.createElement("template");
      node.innerHTML = text;
      return node.content.textContent || "";
    };
    const cardCategory = (card) => {
      const type = catalog.value?.cards[card[2]]?.type;
      return type === "delay" ? "trick" : ["basic", "trick", "equip"].includes(type) ? type : "other";
    };
    const filters = computed(() => [
      { id: "all", label: "全部", count: pile.value.length },
      ...[{ id: "basic", label: "基本" }, { id: "trick", label: "锦囊" }, { id: "equip", label: "装备" }, { id: "other", label: "其他" }].map((filter) => ({ ...filter, count: pile.value.filter((card) => cardCategory(card) === filter.id).length })).filter((filter) => filter.count)
    ]);
    const visibleCards = computed(() => pile.value.map((card, index) => ({ card, key: mode.value + ":" + index + ":" + JSON.stringify(card) })).filter(({ card }) => category.value === "all" || cardCategory(card) === category.value).sort((a, b) => cardCategory(a.card).localeCompare(cardCategory(b.card)) || cardName(a.card).localeCompare(cardName(b.card), "zh-CN") || Object.keys(suitNames).indexOf(a.card[0]) - Object.keys(suitNames).indexOf(b.card[0]) || a.card[1] - b.card[1]));
    async function loadCatalog() {
      if (catalog.value || loading.value) return;
      loading.value = true;
      try {
        const url = new URL("mode/guozhan/index.js", document.baseURI).href;
        const [{ default: guozhan }] = await Promise.all([
          import(
            /* @vite-ignore */
            url
          ),
          Promise.all(["standard", "extra", "guozhan", "yingbian"].map((pack) => importCardPack(pack)))
        ]);
        await Promise.all(_status.importing?.card || []);
        const cards = { ...lib.card, ...guozhan.card };
        const translations = { ...lib.translate, ...guozhan.translate };
        for (const pack of Object.values(lib.imported.card || {})) {
          for (const [key, value] of Object.entries(pack.card || {})) cards[key] ??= value;
          for (const [key, value] of Object.entries(pack.translate || {})) translations[key] ??= value;
        }
        const required = new Set([...normal, ...buildHanjinPile(guozhanFactions, true)].map((card) => card[2]));
        for (const [, rule] of equips) if (rule.replacement) required.add(rule.replacement);
        const missing = [...required].filter((key) => !cards[key]);
        if (missing.length) throw new Error("Missing card definitions: " + missing.join(", "));
        catalog.value = { cards, translations };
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
      selected.value = void 0;
      dialog.value?.showModal();
      void loadCatalog();
    }
    __expose({ open });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("dialog", {
        ref_key: "dialog",
        ref: dialog,
        class: "deck-panel",
        "aria-labelledby": "deck-title",
        onTouchstart: _cache[5] || (_cache[5] = withModifiers(() => {
        }, ["stop"])),
        onTouchmove: _cache[6] || (_cache[6] = withModifiers(() => {
        }, ["stop"])),
        onWheel: _cache[7] || (_cache[7] = withModifiers(() => {
        }, ["stop"]))
      }, [
        createElementVNode("header", _hoisted_1, [
          _cache[8] || (_cache[8] = createElementVNode("h2", { id: "deck-title" }, "国战牌堆", -1)),
          createElementVNode("button", {
            type: "button",
            onClick: _cache[0] || (_cache[0] = ($event) => dialog.value?.close())
          }, "关闭")
        ]),
        createElementVNode("div", _hoisted_2, [
          createElementVNode("small", null, "当前牌堆 · " + toDisplayString(unref(lib).mode.guozhan.config.guozhan_mode.item[mode.value]), 1),
          createElementVNode("button", {
            type: "button",
            onClick: _cache[1] || (_cache[1] = ($event) => {
              dialog.value?.close();
              emit("settings");
            })
          }, "牌堆设置")
        ]),
        mode.value !== "normal" && !isNewDeck.value ? (openBlock(), createElementBlock("p", _hoisted_3, "当前为高级菜单的其他牌堆配置，此处展示原版。")) : createCommentVNode("", true),
        createElementVNode("nav", _hoisted_4, [
          createElementVNode("button", {
            type: "button",
            "aria-pressed": view.value === "cards",
            onClick: _cache[2] || (_cache[2] = ($event) => view.value = "cards")
          }, "牌面 · " + toDisplayString(pile.value.length) + " 张", 9, _hoisted_5),
          isNewDeck.value ? (openBlock(), createElementBlock("button", {
            key: 0,
            type: "button",
            "aria-pressed": view.value === "lords",
            onClick: _cache[3] || (_cache[3] = ($event) => view.value = "lords")
          }, "君主装备 · " + toDisplayString(activeLords.value) + "/" + toDisplayString(unref(equips).length), 9, _hoisted_6)) : createCommentVNode("", true)
        ]),
        loading.value ? (openBlock(), createElementBlock("p", _hoisted_7, "正在加载牌面…")) : !catalog.value ? (openBlock(), createElementBlock("p", _hoisted_8, [
          _cache[9] || (_cache[9] = createTextVNode("牌面加载失败。", -1)),
          createElementVNode("button", {
            type: "button",
            onClick: loadCatalog
          }, "重试")
        ])) : view.value === "cards" ? (openBlock(), createElementBlock("section", _hoisted_9, [
          isNewDeck.value && activeFactions.value.length > 4 ? (openBlock(), createElementBlock("p", _hoisted_10, "预览包含当前所有已启用势力；开局随机禁用多余势力后，会按该局势力替换君主装备。")) : createCommentVNode("", true),
          createElementVNode("nav", _hoisted_11, [
            (openBlock(true), createElementBlock(Fragment, null, renderList(filters.value, (filter) => {
              return openBlock(), createElementBlock("button", {
                key: filter.id,
                type: "button",
                "aria-pressed": category.value === filter.id,
                onClick: ($event) => category.value = filter.id
              }, toDisplayString(filter.label) + " " + toDisplayString(filter.count), 9, _hoisted_12);
            }), 128))
          ]),
          selected.value ? (openBlock(), createElementBlock("section", _hoisted_13, [
            createVNode(GuozhanDeckCard, {
              tuple: selected.value,
              catalog: catalog.value
            }, null, 8, ["tuple", "catalog"]),
            createElementVNode("section", _hoisted_14, [
              createElementVNode("strong", null, toDisplayString(cardName(selected.value)) + " · " + toDisplayString(cardPoint(selected.value)), 1),
              selected.value[4]?.length ? (openBlock(), createElementBlock("small", _hoisted_15, toDisplayString(selected.value[4].map((tag) => translated(tag + "_tag")).join(" ")), 1)) : createCommentVNode("", true),
              createElementVNode("p", null, toDisplayString(cardDescription(selected.value)), 1)
            ]),
            createElementVNode("button", {
              type: "button",
              "aria-label": "关闭卡牌说明",
              onClick: _cache[4] || (_cache[4] = ($event) => selected.value = void 0)
            }, "×")
          ])) : createCommentVNode("", true),
          createElementVNode("section", _hoisted_16, [
            (openBlock(true), createElementBlock(Fragment, null, renderList(visibleCards.value, (entry) => {
              return openBlock(), createElementBlock("button", {
                key: entry.key,
                class: "card-tile",
                type: "button",
                "aria-label": cardName(entry.card) + " " + cardPoint(entry.card),
                onClick: ($event) => selected.value = entry.card
              }, [
                createVNode(GuozhanDeckCard, {
                  tuple: entry.card,
                  catalog: catalog.value
                }, null, 8, ["tuple", "catalog"]),
                createElementVNode("span", _hoisted_18, toDisplayString(cardName(entry.card)), 1)
              ], 8, _hoisted_17);
            }), 128))
          ])
        ])) : (openBlock(), createElementBlock("section", _hoisted_19, [
          _cache[10] || (_cache[10] = createElementVNode("p", { class: "note" }, "未启用势力的装备在本次预览中自动替换或移出。", -1)),
          createElementVNode("section", _hoisted_20, [
            (openBlock(true), createElementBlock(Fragment, null, renderList(unref(equips), ([key, card]) => {
              return openBlock(), createElementBlock("article", {
                key,
                class: normalizeClass(["equip", { inactive: !lordInPile(key) }])
              }, [
                createVNode(GuozhanDeckCard, {
                  tuple: [card.suit, card.number, key, null, []],
                  catalog: catalog.value
                }, null, 8, ["tuple", "catalog"]),
                createElementVNode("section", _hoisted_21, [
                  createElementVNode("strong", null, toDisplayString(card.label), 1),
                  createElementVNode("small", null, toDisplayString(factionNames[card.faction]) + " · " + toDisplayString(suitNames[card.suit]) + toDisplayString(ranks[card.number] || card.number), 1),
                  createElementVNode("small", {
                    class: normalizeClass({ included: lordInPile(key) })
                  }, toDisplayString(lordInPile(key) ? "预览中启用" : "预览中未加入"), 3),
                  createElementVNode("small", null, "关闭：" + toDisplayString(card.replacementLabel), 1)
                ])
              ], 2);
            }), 128))
          ])
        ]))
      ], 544);
    };
  }
});
export {
  _sfc_main as default
};
