import { defineComponent, ref, shallowRef, computed, watch, onUnmounted, openBlock, createElementBlock, withModifiers, createElementVNode, createCommentVNode, toDisplayString, Fragment, renderList, unref, createTextVNode } from "vue";
import { rosterVoices } from "./rosterVoices.js";
import "../../../noname.js";
import { renderGuozhanMuseum } from "../../../mode/guozhan/src/museum.js";
import { readGuozhanPoolSettings, canEnableJin, guozhanCharacterFactions, guozhanCategories, guozhanRosterCharacterVisible, rosterFactionOrder, rosterFactions, guozhanCategoryPacks, rosterExpansionSwitches, guozhanPackEnabled, guozhanCharacterEnabled, guozhanPackMembership, guozhanCommandersEnabled } from "../../../mode/guozhan/src/pool.js";
import { saveLocalMatchSetting } from "../../ui/create/menu/localMatchSettings.js";
import { game } from "../../game/index.js";
import { lib } from "../../library/index.js";
import { get } from "../../get/index.js";
const _hoisted_1 = { class: "roster-header" };
const _hoisted_2 = { id: "roster-title" };
const _hoisted_3 = {
  key: 0,
  role: "status"
};
const _hoisted_4 = {
  key: 1,
  role: "status"
};
const _hoisted_5 = {
  key: 1,
  class: "roster-tabs",
  "aria-label": "武将分类"
};
const _hoisted_6 = ["aria-pressed", "onClick"];
const _hoisted_7 = {
  key: 2,
  class: "roster-summary"
};
const _hoisted_8 = ["aria-label"];
const _hoisted_9 = {
  key: 1,
  class: "profile"
};
const _hoisted_10 = ["src", "alt"];
const _hoisted_11 = { class: "identity-row" };
const _hoisted_12 = {
  key: 0,
  class: "commander"
};
const _hoisted_13 = ["disabled", "aria-checked"];
const _hoisted_14 = { class: "abilities" };
const _hoisted_15 = { class: "skill-heading" };
const _hoisted_16 = ["aria-label", "aria-pressed", "onClick"];
const _hoisted_17 = {
  key: 0,
  role: "status"
};
const _hoisted_18 = {
  key: 0,
  class: "retinue"
};
const _hoisted_19 = { class: "skill-heading" };
const _hoisted_20 = ["src"];
const _hoisted_21 = {
  key: 1,
  class: "rating"
};
const _hoisted_22 = { class: "dimensions" };
const _hoisted_23 = ["value", "aria-label"];
const _hoisted_24 = { key: 0 };
const _hoisted_25 = { class: "skill-heading" };
const _hoisted_26 = ["aria-checked"];
const _hoisted_27 = ["aria-checked", "onClick"];
const _hoisted_28 = { class: "roster-grid" };
const _hoisted_29 = ["data-character", "onClick"];
const _hoisted_30 = {
  key: 0,
  class: "commander"
};
const _hoisted_31 = ["src"];
const _hoisted_32 = ["aria-label", "disabled", "aria-checked", "onClick"];
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "GuozhanRoster",
  emits: ["settings"],
  setup(__props, { expose: __expose, emit: __emit }) {
    const dialog = ref();
    const body = ref();
    const roster = shallowRef();
    const loading = ref(false);
    const emit = __emit;
    const banned = shallowRef([]);
    const settings = shallowRef(readGuozhanPoolSettings(false));
    const deckMode = ref("normal");
    const jinLocked = computed(() => !canEnableJin(settings.value, deckMode.value));
    function blocked(key) {
      if (!jinLocked.value) return false;
      const info = roster.value?.characters[key];
      return !!info && guozhanCharacterFactions(info).includes("jin");
    }
    const category = shallowRef(guozhanCategories[0]);
    const selected = ref(null);
    const commander = computed(() => {
      const pack = roster.value;
      if (!selected.value || !pack) return;
      const entry = pack.commanderInfo(selected.value);
      const follower = entry && pack.characters[entry.follower];
      return follower && guozhanRosterCharacterVisible(follower) ? entry : void 0;
    });
    const rating = computed(() => selected.value && roster.value?.getRating?.(selected.value));
    const sections = computed(() => {
      if (!roster.value || category.value.museum) return [];
      const { characters, membership } = roster.value;
      const current = category.value;
      const ids = Object.keys(characters).filter((id) => {
        const info = characters[id];
        if (!guozhanRosterCharacterVisible(info, id)) return false;
        if (current.followers) return id.startsWith("gz_shibing_");
        return !info.isUnseen && !id.startsWith("gz_shibing");
      }).sort((a, b) => rosterFactionOrder(characters[a]) - rosterFactionOrder(characters[b]));
      if (current.followers) return [{ label: current.label, ids }];
      if (current.standard || current.byFaction) {
        return rosterFactions.map((label) => ({
          label,
          ids: ids.filter((id) => current.packs?.includes(membership[id]) && characters[id].group === label)
        })).filter((section) => section.ids.length);
      }
      return guozhanCategoryPacks(current, membership, ids).map((pack) => ({
        label: pack === "guozhan_other" ? "其他" : pack,
        ids: ids.filter((id) => (membership[id] || "guozhan_other") === pack)
      })).filter((section) => section.ids.length);
    });
    function saveOption(field, key, value) {
      const path = field ? field + "." + key : key;
      saveLocalMatchSetting("guozhanPool." + path, value);
      settings.value = readGuozhanPoolSettings(false);
    }
    function factions(id) {
      return guozhanCharacterFactions(roster.value.characters[id]).map(translate).join(" / ");
    }
    function packKey(id) {
      return category.value.standard ? "guozhan_default" : roster.value.membership[id] || "guozhan_other";
    }
    function packLabel(id) {
      return rosterExpansionSwitches.find(([, key]) => key === packKey(id))?.[0] || "启用分包";
    }
    function packEnabled(id) {
      return guozhanPackEnabled(settings.value, packKey(id));
    }
    function togglePack(id) {
      saveOption("packs", packKey(id), !packEnabled(id));
    }
    function available(id) {
      return !banned.value.includes(id) && guozhanCharacterEnabled(settings.value, id, roster.value.characters[id], packKey(id), deckMode.value);
    }
    function status(id) {
      if (blocked(id)) return "需应变";
      if (banned.value.includes(id)) return "已禁用";
      if (!packEnabled(id)) return "分包关";
      if (available(id)) return "已启用";
      if (id.startsWith("gz_jun_") && !settings.value.jun) return "君主关";
      if (roster.value.characters[id].group === "ye" && !settings.value.wild) return "野心关";
      return "势力关";
    }
    function toggleCharacter(id) {
      if (blocked(id)) return;
      banned.value = banned.value.includes(id) ? banned.value.filter((name) => name !== id) : [...banned.value, id];
      game.saveConfig("guozhan_banned", banned.value);
    }
    async function open() {
      selected.value = null;
      banned.value = lib.config.guozhan_banned || [];
      settings.value = readGuozhanPoolSettings(false);
      deckMode.value = lib.config.mode_config.guozhan?.guozhan_mode || "normal";
      dialog.value?.showModal();
      if (roster.value || loading.value) return;
      loading.value = true;
      try {
        if (game.getFileList) {
          game.promises.getFileList("audio/skill").then(([, files]) => {
            if (files.length) voiceFiles.value = new Set(files.map((file) => "skill/" + file));
          }).catch(() => {
          });
        }
        const url = new URL("mode/guozhan/index.js", document.baseURI).href;
        const { default: mode, getCommanderInfo } = await import(
          /* @vite-ignore */
          url
        );
        roster.value = {
          commanderInfo: getCommanderInfo,
          getRating: mode.get.guozhanRating,
          characters: mode.characterPack.mode_guozhan,
          membership: guozhanPackMembership(mode.characterSort.mode_guozhan),
          translations: mode.translate,
          skills: Object.assign({}, ...Object.values(lib.imported.character || {}).map((pack) => pack.skill), lib.skill, mode.skill)
        };
      } catch {
        roster.value = void 0;
      } finally {
        loading.value = false;
      }
    }
    __expose({ open });
    function chooseCategory(next) {
      category.value = next;
      selected.value = null;
      body.value?.scrollTo(0, 0);
    }
    function chooseCharacter(id) {
      selected.value = id;
      body.value?.scrollTo(0, 0);
    }
    function mountMuseum(host) {
      if (host instanceof HTMLElement && !host.hasChildNodes() && roster.value) {
        renderGuozhanMuseum(host, roster.value.characters, roster.value.membership, translate, roster.value.skills);
      }
    }
    function lookupTranslation(key) {
      return roster.value?.translations[key] || lib.translate[key] || Object.values(lib.imported.character || {}).find((pack) => pack.translate?.[key])?.translate?.[key];
    }
    function translate(key) {
      return lookupTranslation(key) || get.translation(key);
    }
    function characterName(id) {
      return lookupTranslation(id) || translate(id.replace(/^gz_/, ""));
    }
    function skillTranslation(skill, suffix = "") {
      const inherited = roster.value?.skills[skill]?.inherit;
      return lookupTranslation(skill + suffix) || inherited && lookupTranslation(inherited + suffix);
    }
    const voiceFiles = shallowRef();
    const details = computed(() => {
      const id = selected.value;
      const pack = roster.value;
      if (!id || !pack) return [];
      return pack.characters[id].skills.map((skill) => ({
        skill,
        name: skillTranslation(skill) || get.translation(skill),
        files: rosterVoices(skill, id, pack.skills).filter((path) => !voiceFiles.value || voiceFiles.value.has(path))
      }));
    });
    const playing = ref("");
    const failed = ref("");
    const notice = ref("");
    let voice;
    function stopVoice() {
      voice?.pause();
      voice = void 0;
      playing.value = "";
      failed.value = "";
    }
    watch(selected, stopVoice);
    onUnmounted(stopVoice);
    function preview(skill, file) {
      const wasPlaying = playing.value === file;
      stopVoice();
      if (wasPlaying) return;
      if (!lib.config.background_speak || !lib.config.volumn_audio) {
        failed.value = skill;
        notice.value = "请先开启技能语音并调高音效音量";
        return;
      }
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
    function skillDescription(skill) {
      const description = skillTranslation(skill, "_info");
      if (!description) return "暂无技能说明";
      return new DOMParser().parseFromString(description, "text/html").body.textContent;
    }
    function portrait(id) {
      const info = roster.value.characters[id];
      const original = info.hasSkinInGuozhan && get.config("guozhanSkin", "guozhan") !== false ? id : id.slice(3);
      return lib.assetURL + (info.img || `image/character/${original}.jpg`);
    }
    function usePlaceholder(event) {
      const image = event.target;
      if (!image.src.endsWith("/default_silhouette_male.jpg")) {
        image.src = lib.assetURL + "image/character/default_silhouette_male.jpg";
      }
    }
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("dialog", {
        ref_key: "dialog",
        ref: dialog,
        class: "roster-dialog",
        "aria-labelledby": "roster-title",
        onTouchstart: _cache[5] || (_cache[5] = withModifiers(() => {
        }, ["stop"])),
        onTouchmove: _cache[6] || (_cache[6] = withModifiers(() => {
        }, ["stop"])),
        onTouchend: _cache[7] || (_cache[7] = withModifiers(() => {
        }, ["stop"])),
        onTouchcancel: _cache[8] || (_cache[8] = withModifiers(() => {
        }, ["stop"])),
        onWheel: _cache[9] || (_cache[9] = withModifiers(() => {
        }, ["stop"])),
        onPointerdown: _cache[10] || (_cache[10] = withModifiers(() => {
        }, ["stop"])),
        onPointermove: _cache[11] || (_cache[11] = withModifiers(() => {
        }, ["stop"])),
        onPointerup: _cache[12] || (_cache[12] = withModifiers(() => {
        }, ["stop"])),
        onPointercancel: _cache[13] || (_cache[13] = withModifiers(() => {
        }, ["stop"])),
        onClick: _cache[14] || (_cache[14] = withModifiers(() => {
        }, ["stop"])),
        onClose: _cache[15] || (_cache[15] = ($event) => selected.value = null)
      }, [
        createElementVNode("header", _hoisted_1, [
          selected.value ? (openBlock(), createElementBlock("button", {
            key: 0,
            type: "button",
            onClick: _cache[0] || (_cache[0] = ($event) => selected.value = null)
          }, "返回列表")) : createCommentVNode("", true),
          createElementVNode("h2", _hoisted_2, toDisplayString(selected.value ? "武将详情" : "国战将池"), 1),
          createElementVNode("button", {
            type: "button",
            onClick: _cache[1] || (_cache[1] = ($event) => dialog.value?.close())
          }, "关闭")
        ]),
        loading.value ? (openBlock(), createElementBlock("p", _hoisted_3, "正在加载武将")) : !roster.value ? (openBlock(), createElementBlock("p", _hoisted_4, "将池加载失败，请关闭后重试")) : (openBlock(), createElementBlock(Fragment, { key: 2 }, [
          !selected.value ? (openBlock(), createElementBlock("button", {
            key: 0,
            type: "button",
            class: "pool-settings",
            onClick: _cache[2] || (_cache[2] = ($event) => {
              dialog.value?.close();
              emit("settings");
            })
          }, "将池配置")) : createCommentVNode("", true),
          !selected.value ? (openBlock(), createElementBlock("nav", _hoisted_5, [
            (openBlock(true), createElementBlock(Fragment, null, renderList(unref(guozhanCategories), (item) => {
              return openBlock(), createElementBlock("button", {
                key: item.label,
                type: "button",
                "aria-pressed": category.value === item,
                onClick: ($event) => chooseCategory(item)
              }, toDisplayString(item.label), 9, _hoisted_6);
            }), 128))
          ])) : createCommentVNode("", true),
          !selected.value ? (openBlock(), createElementBlock("div", _hoisted_7, [..._cache[16] || (_cache[16] = [
            createElementVNode("small", null, "单机 · 自动保存，下局生效", -1)
          ])])) : createCommentVNode("", true),
          createElementVNode("section", {
            ref_key: "body",
            ref: body,
            class: "roster-body",
            "aria-label": selected.value ? "武将详情" : "武将列表"
          }, [
            category.value.museum ? (openBlock(), createElementBlock("section", {
              key: 0,
              ref: mountMuseum,
              class: "guozhan-museum",
              "aria-label": "历史博物馆"
            })) : selected.value ? (openBlock(), createElementBlock("div", _hoisted_9, [
              (openBlock(), createElementBlock("img", {
                key: selected.value,
                class: "portrait",
                src: portrait(selected.value),
                alt: characterName(selected.value),
                onError: usePlaceholder
              }, null, 40, _hoisted_10)),
              createElementVNode("div", _hoisted_11, [
                createElementVNode("h3", null, toDisplayString(characterName(selected.value)) + " · " + toDisplayString(factions(selected.value)), 1),
                commander.value ? (openBlock(), createElementBlock("strong", _hoisted_12, "统领")) : createCommentVNode("", true),
                !category.value.followers ? (openBlock(), createElementBlock("button", {
                  key: 1,
                  type: "button",
                  role: "switch",
                  disabled: blocked(selected.value),
                  "aria-checked": !blocked(selected.value) && !banned.value.includes(selected.value),
                  onClick: _cache[3] || (_cache[3] = ($event) => toggleCharacter(selected.value))
                }, toDisplayString(status(selected.value)), 9, _hoisted_13)) : createCommentVNode("", true)
              ]),
              createElementVNode("div", _hoisted_14, [
                (openBlock(true), createElementBlock(Fragment, null, renderList(details.value, ({ skill, name, files }) => {
                  return openBlock(), createElementBlock("article", { key: skill }, [
                    createElementVNode("header", _hoisted_15, [
                      createElementVNode("h4", null, toDisplayString(name), 1),
                      (openBlock(true), createElementBlock(Fragment, null, renderList(files, (file, index) => {
                        return openBlock(), createElementBlock("button", {
                          key: file,
                          type: "button",
                          class: "skill-voice",
                          "aria-label": name + "配音 " + (index + 1),
                          "aria-pressed": playing.value === file,
                          onClick: ($event) => preview(skill, file)
                        }, "配音 " + toDisplayString(index + 1), 9, _hoisted_16);
                      }), 128))
                    ]),
                    failed.value === skill ? (openBlock(), createElementBlock("small", _hoisted_17, toDisplayString(notice.value), 1)) : createCommentVNode("", true),
                    createElementVNode("p", null, toDisplayString(skillDescription(skill)), 1)
                  ]);
                }), 128)),
                commander.value ? (openBlock(), createElementBlock("section", _hoisted_18, [
                  createElementVNode("header", _hoisted_19, [
                    createElementVNode("img", {
                      src: portrait(commander.value.follower),
                      alt: "",
                      onError: usePlaceholder
                    }, null, 40, _hoisted_20),
                    createElementVNode("div", null, [
                      createElementVNode("h4", null, toDisplayString(commander.value.unique ? "偏将（限一）" : "翼从") + " · " + toDisplayString(commander.value.name), 1),
                      createElementVNode("small", null, "印牌【" + toDisplayString(commander.value.cardName) + "】" + toDisplayString(commander.value.ignoreDistance ? "（无距离限制）" : ""), 1)
                    ])
                  ]),
                  (openBlock(true), createElementBlock(Fragment, null, renderList(commander.value.skills, (skill) => {
                    return openBlock(), createElementBlock("p", { key: skill }, [
                      createElementVNode("b", null, toDisplayString(skillTranslation(skill) || translate(skill)), 1),
                      createTextVNode(toDisplayString(skillDescription(skill)), 1)
                    ]);
                  }), 128))
                ])) : createCommentVNode("", true),
                rating.value ? (openBlock(), createElementBlock("section", _hoisted_21, [
                  (openBlock(), createElementBlock("details", {
                    key: selected.value,
                    class: "rating-info"
                  }, [
                    createElementVNode("summary", null, [
                      createElementVNode("h4", null, [
                        _cache[17] || (_cache[17] = createTextVNode("单将基础分 ", -1)),
                        createElementVNode("strong", null, toDisplayString(rating.value.baseScore), 1),
                        _cache[18] || (_cache[18] = createTextVNode(" / 100 ", -1)),
                        _cache[19] || (_cache[19] = createElementVNode("span", { "aria-label": "评分说明" }, "ⓘ", -1)),
                        _cache[20] || (_cache[20] = createElementVNode("small", null, "各项满分 10 分", -1))
                      ])
                    ]),
                    createElementVNode("p", null, toDisplayString(rating.value.explanation), 1)
                  ])),
                  createElementVNode("div", _hoisted_22, [
                    (openBlock(true), createElementBlock(Fragment, null, renderList(rating.value.dimensions, ({ label, value }) => {
                      return openBlock(), createElementBlock("span", { key: label }, [
                        createTextVNode(toDisplayString(label) + " ", 1),
                        createElementVNode("meter", {
                          min: "0",
                          max: "10",
                          value,
                          "aria-label": label
                        }, null, 8, _hoisted_23),
                        createTextVNode(" " + toDisplayString(value), 1)
                      ]);
                    }), 128))
                  ])
                ])) : createCommentVNode("", true)
              ])
            ])) : (openBlock(), createElementBlock(Fragment, { key: 2 }, [
              !sections.value.length ? (openBlock(), createElementBlock("p", _hoisted_24, "此分类暂无可浏览的武将")) : createCommentVNode("", true),
              (openBlock(true), createElementBlock(Fragment, null, renderList(sections.value, (section) => {
                return openBlock(), createElementBlock("section", {
                  key: section.label,
                  class: "roster-section"
                }, [
                  createElementVNode("div", _hoisted_25, [
                    createElementVNode("h3", null, toDisplayString(translate(section.label)), 1),
                    category.value.followers ? (openBlock(), createElementBlock("button", {
                      key: 0,
                      type: "button",
                      role: "switch",
                      "aria-checked": unref(guozhanCommandersEnabled)(settings.value),
                      onClick: _cache[4] || (_cache[4] = ($event) => saveOption("", "commanders", !unref(guozhanCommandersEnabled)(settings.value)))
                    }, "启用统领", 8, _hoisted_26)) : (openBlock(), createElementBlock(Fragment, { key: 1 }, [
                      createElementVNode("button", {
                        type: "button",
                        role: "switch",
                        "aria-checked": packEnabled(section.ids[0]),
                        onClick: ($event) => togglePack(section.ids[0])
                      }, toDisplayString(packLabel(section.ids[0])), 9, _hoisted_27),
                      createElementVNode("small", null, "入池 " + toDisplayString(section.ids.filter(available).length) + " / " + toDisplayString(section.ids.length), 1)
                    ], 64))
                  ]),
                  createElementVNode("ul", _hoisted_28, [
                    (openBlock(true), createElementBlock(Fragment, null, renderList(section.ids, (id) => {
                      return openBlock(), createElementBlock("li", { key: id }, [
                        createElementVNode("button", {
                          type: "button",
                          "data-character": id,
                          onClick: ($event) => chooseCharacter(id)
                        }, [
                          roster.value.commanderInfo(id) ? (openBlock(), createElementBlock("strong", _hoisted_30, "统领")) : createCommentVNode("", true),
                          createElementVNode("img", {
                            src: portrait(id),
                            alt: "",
                            loading: "lazy",
                            onError: usePlaceholder
                          }, null, 40, _hoisted_31),
                          createElementVNode("span", null, toDisplayString(characterName(id)), 1),
                          createElementVNode("small", null, toDisplayString(factions(id)), 1)
                        ], 8, _hoisted_29),
                        !category.value.followers ? (openBlock(), createElementBlock("button", {
                          key: 0,
                          type: "button",
                          role: "switch",
                          "aria-label": characterName(id),
                          disabled: blocked(id),
                          "aria-checked": !blocked(id) && !banned.value.includes(id),
                          onClick: ($event) => toggleCharacter(id)
                        }, toDisplayString(status(id)), 9, _hoisted_32)) : createCommentVNode("", true)
                      ]);
                    }), 128))
                  ])
                ]);
              }), 128))
            ], 64))
          ], 8, _hoisted_8)
        ], 64))
      ], 544);
    };
  }
});
export {
  _sfc_main as default
};
