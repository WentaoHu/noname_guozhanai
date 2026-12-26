import { defineComponent, ref, shallowRef, computed, watch, onUnmounted, openBlock, createElementBlock, withModifiers, createElementVNode, Fragment, renderList, toDisplayString, unref, createTextVNode, createCommentVNode } from "vue";
import { rosterVoices } from "./rosterVoices.js";
import "../../../noname.js";
import { readGuozhanPoolSettings, guozhanCategories, showUnmaintainedGuozhan, guozhanRosterCharacterVisible, guozhanFactions, guozhanCategoryPacks, guozhanPackMembership, guozhanPoolConfigKey } from "../../../mode/guozhan/src/pool.js";
import { game } from "../../game/index.js";
import { lib } from "../../library/index.js";
import { get } from "../../get/index.js";
const _hoisted_1 = { class: "roster-header" };
const _hoisted_2 = {
  key: 0,
  role: "status"
};
const _hoisted_3 = {
  key: 1,
  role: "status"
};
const _hoisted_4 = {
  class: "roster-tabs",
  "aria-label": "武将分类"
};
const _hoisted_5 = ["aria-pressed", "onClick"];
const _hoisted_6 = { class: "roster-filter" };
const _hoisted_7 = ["checked"];
const _hoisted_8 = { class: "skill-heading" };
const _hoisted_9 = ["aria-label", "aria-pressed", "onClick"];
const _hoisted_10 = {
  key: 0,
  role: "status"
};
const _hoisted_11 = { key: 0 };
const _hoisted_12 = { class: "roster-grid" };
const _hoisted_13 = ["data-character", "onClick"];
const _hoisted_14 = ["src"];
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "GuozhanRoster",
  setup(__props, { expose: __expose }) {
    const dialog = ref();
    const body = ref();
    const roster = shallowRef();
    const loading = ref(false);
    const settings = ref(readGuozhanPoolSettings(false));
    const category = shallowRef(guozhanCategories[0]);
    const selected = ref(null);
    const categories = computed(() => guozhanCategories.filter((item) => !item.unmaintained || showUnmaintainedGuozhan(settings.value)));
    const sections = computed(() => {
      if (!roster.value) return [];
      const { characters, membership } = roster.value;
      const current = category.value;
      const ids = Object.keys(characters).filter((id) => {
        if (current.followers) return id.startsWith("gz_shibing_");
        const info = characters[id];
        return !info.isUnseen && !id.startsWith("gz_shibing") && guozhanRosterCharacterVisible(current, info, settings.value);
      });
      if (current.followers) return [{ label: current.label, ids }];
      if (current.standard || current.byFaction) {
        return guozhanFactions.map((label) => ({
          label,
          ids: ids.filter((id) => current.packs?.includes(membership[id]) && characters[id].group === label)
        })).filter((section) => section.ids.length);
      }
      return guozhanCategoryPacks(current, membership, ids).map((pack) => ({
        label: pack === "guozhan_other" ? "其他" : pack,
        ids: ids.filter((id) => (membership[id] || "guozhan_other") === pack)
      })).filter((section) => section.ids.length);
    });
    async function open() {
      settings.value = readGuozhanPoolSettings(false);
      if (!categories.value.includes(category.value)) chooseCategory(categories.value[0]);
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
        const { default: mode } = await import(
          /* @vite-ignore */
          url
        );
        roster.value = {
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
    function toggleUnmaintained(event) {
      settings.value = { ...readGuozhanPoolSettings(false), showUnmaintained: event.target.checked };
      game.saveConfig(guozhanPoolConfigKey(false), settings.value);
      const id = selected.value;
      if (!categories.value.includes(category.value)) chooseCategory(categories.value[0]);
      else if (id && !sections.value.some((section) => section.ids.includes(id))) selected.value = null;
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
        onTouchstart: _cache[2] || (_cache[2] = withModifiers(() => {
        }, ["stop"])),
        onTouchmove: _cache[3] || (_cache[3] = withModifiers(() => {
        }, ["stop"])),
        onTouchend: _cache[4] || (_cache[4] = withModifiers(() => {
        }, ["stop"])),
        onWheel: _cache[5] || (_cache[5] = withModifiers(() => {
        }, ["stop"])),
        onClose: _cache[6] || (_cache[6] = ($event) => selected.value = null)
      }, [
        createElementVNode("header", _hoisted_1, [
          _cache[7] || (_cache[7] = createElementVNode("h2", { id: "roster-title" }, "国战将池", -1)),
          createElementVNode("button", {
            type: "button",
            onClick: _cache[0] || (_cache[0] = ($event) => dialog.value?.close())
          }, "关闭")
        ]),
        loading.value ? (openBlock(), createElementBlock("p", _hoisted_2, "正在加载武将")) : !roster.value ? (openBlock(), createElementBlock("p", _hoisted_3, "将池加载失败，请关闭后重试")) : (openBlock(), createElementBlock(Fragment, { key: 2 }, [
          createElementVNode("nav", _hoisted_4, [
            (openBlock(true), createElementBlock(Fragment, null, renderList(categories.value, (item) => {
              return openBlock(), createElementBlock("button", {
                key: item.label,
                type: "button",
                "aria-pressed": category.value === item,
                onClick: ($event) => chooseCategory(item)
              }, toDisplayString(item.label), 9, _hoisted_5);
            }), 128))
          ]),
          createElementVNode("label", _hoisted_6, [
            createElementVNode("input", {
              type: "checkbox",
              checked: unref(showUnmaintainedGuozhan)(settings.value),
              onChange: toggleUnmaintained
            }, null, 40, _hoisted_7),
            _cache[8] || (_cache[8] = createTextVNode(" 显示未维护武将 ", -1))
          ]),
          createElementVNode("section", {
            ref_key: "body",
            ref: body,
            class: "roster-body",
            "aria-label": "武将列表"
          }, [
            selected.value ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
              createElementVNode("button", {
                type: "button",
                onClick: _cache[1] || (_cache[1] = ($event) => selected.value = null)
              }, "返回列表"),
              createElementVNode("h3", null, toDisplayString(characterName(selected.value)) + " · " + toDisplayString(translate(roster.value.characters[selected.value].group)), 1),
              (openBlock(true), createElementBlock(Fragment, null, renderList(details.value, ({ skill, name, files }) => {
                return openBlock(), createElementBlock("article", { key: skill }, [
                  createElementVNode("header", _hoisted_8, [
                    createElementVNode("h4", null, toDisplayString(name), 1),
                    (openBlock(true), createElementBlock(Fragment, null, renderList(files, (file, index) => {
                      return openBlock(), createElementBlock("button", {
                        key: file,
                        type: "button",
                        class: "skill-voice",
                        "aria-label": name + "配音 " + (index + 1),
                        "aria-pressed": playing.value === file,
                        onClick: ($event) => preview(skill, file)
                      }, "配音 " + toDisplayString(index + 1), 9, _hoisted_9);
                    }), 128))
                  ]),
                  failed.value === skill ? (openBlock(), createElementBlock("small", _hoisted_10, toDisplayString(notice.value), 1)) : createCommentVNode("", true),
                  createElementVNode("p", null, toDisplayString(skillDescription(skill)), 1)
                ]);
              }), 128))
            ], 64)) : (openBlock(), createElementBlock(Fragment, { key: 1 }, [
              !sections.value.length ? (openBlock(), createElementBlock("p", _hoisted_11, "此分类暂无可浏览的武将")) : createCommentVNode("", true),
              (openBlock(true), createElementBlock(Fragment, null, renderList(sections.value, (section) => {
                return openBlock(), createElementBlock("section", {
                  key: section.label,
                  class: "roster-section"
                }, [
                  createElementVNode("h3", null, toDisplayString(translate(section.label)), 1),
                  createElementVNode("ul", _hoisted_12, [
                    (openBlock(true), createElementBlock(Fragment, null, renderList(section.ids, (id) => {
                      return openBlock(), createElementBlock("li", { key: id }, [
                        createElementVNode("button", {
                          type: "button",
                          "data-character": id,
                          onClick: ($event) => chooseCharacter(id)
                        }, [
                          createElementVNode("img", {
                            src: portrait(id),
                            alt: "",
                            loading: "lazy",
                            onError: usePlaceholder
                          }, null, 40, _hoisted_14),
                          createElementVNode("span", null, toDisplayString(characterName(id)), 1)
                        ], 8, _hoisted_13)
                      ]);
                    }), 128))
                  ])
                ]);
              }), 128))
            ], 64))
          ], 512)
        ], 64))
      ], 544);
    };
  }
});
export {
  _sfc_main as default
};
