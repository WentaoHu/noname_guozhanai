import { defineComponent, ref, onMounted, openBlock, createElementBlock, Fragment, renderList, createElementVNode, unref, normalizeClass, toDisplayString, createCommentVNode, withModifiers, createTextVNode, createBlock } from "vue";
import "../../../noname.js";
import { DefaultSplash } from "./default-splash.js";
import { delay } from "../../util/index.js";
import Academy from "./Academy.vue.js";
import { progress, chapters } from "./academy.js";
import GuozhanRoster from "./GuozhanRoster.vue.js";
import GuozhanSettings from "./GuozhanSettings.vue.js";
import _sfc_main$1 from "./LocalMatchSettings.vue.js";
import GuozhanDeck from "./GuozhanDeck.vue.js";
import { _status } from "../../status/index.js";
import { lib } from "../../library/index.js";
import { get } from "../../get/index.js";
var define_NONAME_BUILD_VERSION_default = { commit: "0c7299bd9c4f3b553d977ce0272987b3bfe61ad6", summary: "Merge pull request #366 from WentaoHu/codex/fix-ios-match-export" };
const _hoisted_1 = ["link", "index", "aria-label"];
const _hoisted_2 = { class: "splashtext" };
const _hoisted_3 = {
  key: 0,
  class: "academy-badge"
};
const _hoisted_4 = {
  class: "build-version",
  "aria-label": "游戏版本"
};
const _hoisted_5 = ["href"];
const _hoisted_6 = {
  key: 1,
  class: "build-version-status",
  "aria-live": "polite"
};
const _hoisted_7 = ["title"];
const academyKey = "guozhan-academy";
const rosterKey = "guozhan-roster";
const deckKey = "guozhan-deck";
const appearanceKey = "guozhan-appearance";
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "OnloadSplash",
  props: {
    handle: { type: Function },
    click: { type: Function }
  },
  setup(__props) {
    const props = __props;
    const academy = ref();
    const completed = progress().done.length;
    function teach(chapter, step) {
      clicked = true;
      Reflect.set(_status, "academy", { chapter, step });
      props.click("guozhan", nodeList.value[entries.indexOf("guozhan")]);
    }
    const shortcuts = {
      [academyKey]: { label: "教学", cover: "" },
      [rosterKey]: { label: "将池", cover: "identity" },
      [deckKey]: { label: "牌堆", cover: "single" },
      [appearanceKey]: { label: "界面设置", cover: "versus" }
    };
    const entries = [...lib.config.all.mode];
    if (entries.includes("guozhan")) entries.push(...Object.keys(shortcuts));
    const roster = ref();
    const deck = ref();
    const nodeList = ref([]);
    let clicked = false;
    const settings = ref();
    const matchSettings = ref();
    const summary = ref("");
    function refreshSummary() {
      const config = lib.config.mode_config.guozhan || {};
      const rules = lib.mode.guozhan.config;
      const deck2 = config.guozhan_mode ?? rules.guozhan_mode.init;
      summary.value = (config.player_number ?? rules.player_number.init) + " 人 · " + (rules.guozhan_mode.item[deck2] || deck2);
    }
    function startLegacy() {
      if (clicked) return;
      clicked = true;
      _status.openGuozhanLegacyMenu = true;
      props.click("guozhan", nodeList.value[entries.indexOf("guozhan")]);
    }
    if (entries.includes("guozhan")) refreshSummary();
    const buildVersion = define_NONAME_BUILD_VERSION_default;
    const commitUrl = buildVersion && `https://github.com/WentaoHu/noname_guozhanai/commit/${buildVersion.commit}`;
    const canCheckVersion = Boolean(buildVersion && true && /^https?:$/.test(location.protocol));
    const versionStatus = ref(
      !buildVersion ? "未知" : false ? "本地开发" : canCheckVersion ? "正在检查" : ""
    );
    async function checkPublishedVersion() {
      try {
        const response = await fetch("https://wentaohu.github.io/noname_guozhanai/build-version.json", {
          cache: "no-store",
          signal: AbortSignal.timeout(5e3)
        });
        if (!response.ok) throw new Error();
        const { commit } = await response.json();
        if (typeof commit !== "string" || !/^[a-f0-9]{40}$/.test(commit)) throw new Error();
        versionStatus.value = commit === buildVersion?.commit ? "已是最新发布" : `Pages 发布版本 ${commit.slice(0, 7)}，请检查更新`;
      } catch {
        versionStatus.value = "暂时无法检查";
      }
    }
    function setCover(node, mode, handle) {
      const avatar = node.querySelector(".avatar");
      if (mode === academyKey) {
        avatar.setBackgroundImage("image/guozhan/character/gz_zhugeliang.jpg");
        return;
      }
      const cover = shortcuts[mode]?.cover;
      const background = cover || lib.config.all.stockmode.includes(mode) ? handle(cover || mode) : lib.mode[mode].splash;
      const link = lib.init.parseResourceAddress(background);
      if (link.protocol === "db:") avatar.setBackgroundDB(link.href);
      else avatar.setBackgroundImage(link.href);
    }
    function changeStyle(style) {
      const splash = lib.onloadSplashes.find((item) => item.id === style);
      if (!(splash instanceof DefaultSplash)) return;
      nodeList.value[0].parentElement.dataset.splash_style = style;
      const handle = splash.handle.bind(splash);
      for (const node of nodeList.value) {
        setCover(node, entries[Number(node.getAttribute("index"))], handle);
      }
    }
    onMounted(() => {
      const request = sessionStorage.getItem(academyKey);
      sessionStorage.removeItem(academyKey);
      if (request && academy.value) {
        const [chapter, step] = request.split("/").map(Number);
        if (chapters[chapter - 1]?.steps[step]) teach(chapter, step);
        else academy.value.open(chapter || 0);
      }
      if (canCheckVersion) void checkPublishedVersion();
      nodeList.value.forEach(async (node) => {
        const index = parseInt(node.getAttribute("index") || "0");
        const mode = entries[index];
        function activate() {
          if (clicked) return;
          if (mode === academyKey) {
            academy.value?.open();
            return;
          }
          if (mode === rosterKey) {
            void roster.value?.open();
            return;
          }
          if (mode === deckKey) {
            deck.value?.open();
            return;
          }
          if (mode === appearanceKey) {
            settings.value?.open("display");
            return;
          }
          clicked = true;
          props.click(mode, node);
        }
        if (shortcuts[mode]) node.addEventListener("click", activate);
        else node.listen(activate);
        node.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          if (!event.repeat) activate();
        });
        setCover(node, mode, props.handle);
        if (!lib.config.touchscreen) {
          node.addEventListener("mousedown", () => node.classList.add("glow"));
          node.addEventListener("mouseup", () => node.classList.remove("glow"));
          node.addEventListener("mouseleave", () => node.classList.remove("glow"));
        }
        await delay(index * 100);
        node.show();
      });
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock(Fragment, null, [
        (openBlock(), createElementBlock(Fragment, null, renderList(entries, (mode, index) => {
          return createElementVNode("div", {
            class: normalizeClass(["hidden", { "roster-entry": mode === rosterKey, "deck-entry": mode === deckKey, "appearance-entry": mode === appearanceKey }]),
            key: mode,
            link: shortcuts[mode] ? null : mode,
            index,
            role: "button",
            tabindex: "0",
            "aria-label": shortcuts[mode]?.label || unref(get).translation(mode),
            ref_for: true,
            ref_key: "nodeList",
            ref: nodeList
          }, [
            createElementVNode("div", _hoisted_2, toDisplayString(shortcuts[mode]?.label || unref(get).translation(mode)), 1),
            _cache[9] || (_cache[9] = createElementVNode("div", { class: "avatar" }, null, -1)),
            mode === academyKey ? (openBlock(), createElementBlock("span", _hoisted_3, toDisplayString(unref(completed) ? "已学 " + unref(completed) + "/10 章" : "新手推荐"), 1)) : createCommentVNode("", true),
            mode === "guozhan" ? (openBlock(), createElementBlock("button", {
              key: 1,
              class: "adjust",
              onKeydown: _cache[0] || (_cache[0] = withModifiers(() => {
              }, ["stop"])),
              onTouchend: _cache[1] || (_cache[1] = withModifiers(() => {
              }, ["stop"])),
              onClick: _cache[2] || (_cache[2] = withModifiers(($event) => matchSettings.value?.open(), ["stop"]))
            }, [
              createElementVNode("span", null, toDisplayString(summary.value), 1),
              _cache[8] || (_cache[8] = createTextVNode("调整规则 ", -1))
            ], 32)) : createCommentVNode("", true)
          ], 10, _hoisted_1);
        }), 64)),
        entries.includes(academyKey) ? (openBlock(), createBlock(Academy, {
          key: 0,
          ref_key: "academy",
          ref: academy,
          onStart: teach
        }, null, 512)) : createCommentVNode("", true),
        entries.includes(rosterKey) ? (openBlock(), createBlock(GuozhanRoster, {
          key: 1,
          ref_key: "roster",
          ref: roster,
          onSettings: _cache[3] || (_cache[3] = ($event) => matchSettings.value?.open("武将"))
        }, null, 512)) : createCommentVNode("", true),
        entries.includes(deckKey) ? (openBlock(), createBlock(GuozhanDeck, {
          key: 2,
          ref_key: "deck",
          ref: deck,
          onSettings: _cache[4] || (_cache[4] = ($event) => matchSettings.value?.open("卡牌"))
        }, null, 512)) : createCommentVNode("", true),
        entries.includes("guozhan") ? (openBlock(), createElementBlock("button", {
          key: 3,
          class: "home-settings",
          onClick: _cache[5] || (_cache[5] = ($event) => settings.value?.open())
        }, "设置")) : createCommentVNode("", true),
        entries.includes("guozhan") ? (openBlock(), createBlock(GuozhanSettings, {
          key: 4,
          ref_key: "settings",
          ref: settings,
          onStyleChange: changeStyle,
          onClose: refreshSummary,
          onLegacy: startLegacy,
          onMatchSettings: _cache[6] || (_cache[6] = ($event) => matchSettings.value?.open())
        }, null, 512)) : createCommentVNode("", true),
        entries.includes("guozhan") ? (openBlock(), createBlock(_sfc_main$1, {
          key: 5,
          ref_key: "matchSettings",
          ref: matchSettings,
          onChange: refreshSummary,
          onBrowse: _cache[7] || (_cache[7] = ($event) => $event === "roster" ? roster.value?.open() : deck.value?.open())
        }, null, 512)) : createCommentVNode("", true),
        createElementVNode("aside", _hoisted_4, [
          createElementVNode("header", null, [
            _cache[10] || (_cache[10] = createElementVNode("span", null, "当前版本", -1)),
            unref(buildVersion) ? (openBlock(), createElementBlock("a", {
              key: 0,
              href: unref(commitUrl),
              target: "_blank",
              rel: "noopener"
            }, toDisplayString(unref(buildVersion).commit.slice(0, 7)), 9, _hoisted_5)) : createCommentVNode("", true),
            versionStatus.value ? (openBlock(), createElementBlock("span", _hoisted_6, toDisplayString(versionStatus.value), 1)) : createCommentVNode("", true)
          ]),
          unref(buildVersion) ? (openBlock(), createElementBlock("p", {
            key: 0,
            title: unref(buildVersion).summary
          }, toDisplayString(unref(buildVersion).summary), 9, _hoisted_7)) : createCommentVNode("", true)
        ])
      ], 64);
    };
  }
});
export {
  _sfc_main as default
};
