import { defineComponent, ref, onMounted, openBlock, createElementBlock, Fragment, renderList, createElementVNode, unref, normalizeClass, toDisplayString, createBlock, createCommentVNode } from "vue";
import "../../../noname.js";
import { delay } from "../../util/index.js";
import GuozhanRoster from "./GuozhanRoster.vue.js";
import { lib } from "../../library/index.js";
import { get } from "../../get/index.js";
var define_NONAME_BUILD_VERSION_default = { commit: "a767f02366c9a5fe06a08a273fbbfc4a657cfa7d", summary: "Merge pull request #104 from WentaoHu/codex/luojun-skills" };
const _hoisted_1 = ["link", "index", "aria-label"];
const _hoisted_2 = { class: "splashtext" };
const _hoisted_3 = {
  class: "build-version",
  "aria-label": "游戏版本"
};
const _hoisted_4 = ["href"];
const _hoisted_5 = {
  key: 1,
  class: "build-version-status",
  "aria-live": "polite"
};
const _hoisted_6 = ["title"];
const rosterKey = "guozhan-roster";
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "OnloadSplash",
  props: {
    handle: { type: Function },
    click: { type: Function }
  },
  setup(__props) {
    const props = __props;
    const entries = [...lib.config.all.mode];
    if (entries.includes("guozhan")) entries.push(rosterKey);
    const roster = ref();
    const nodeList = ref([]);
    let clicked = false;
    const buildVersion = define_NONAME_BUILD_VERSION_default;
    const commitUrl = buildVersion && `https://github.com/WentaoHu/noname_guozhanai/commit/${buildVersion.commit}`;
    const canCheckVersion = Boolean(buildVersion && true && /^https?:$/.test(location.protocol));
    const versionStatus = ref(
      !buildVersion ? "未知" : false ? "本地开发" : canCheckVersion ? "正在检查" : ""
    );
    async function checkPublishedVersion() {
      try {
        const response = await fetch(new URL("build-version.json", document.baseURI), {
          cache: "no-store",
          signal: AbortSignal.timeout(5e3)
        });
        if (!response.ok) throw new Error();
        const { commit } = await response.json();
        if (typeof commit !== "string" || !/^[a-f0-9]{40}$/.test(commit)) throw new Error();
        versionStatus.value = commit === buildVersion?.commit ? "已是最新发布" : `线上版本 ${commit.slice(0, 7)}`;
      } catch {
        versionStatus.value = "暂无法检查";
      }
    }
    onMounted(() => {
      if (canCheckVersion) void checkPublishedVersion();
      nodeList.value.forEach(async (node) => {
        const index = parseInt(node.getAttribute("index") || "0");
        const mode = entries[index];
        function activate() {
          if (clicked) return;
          if (mode === rosterKey) {
            void roster.value?.open();
            return;
          }
          clicked = true;
          props.click(mode, node);
        }
        node.listen(activate);
        node.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          if (!event.repeat) activate();
        });
        const avatar = node.querySelector(".avatar");
        const image = mode === rosterKey ? "identity" : mode;
        const background = lib.config.all.stockmode.includes(image) || mode === rosterKey ? props.handle(image) : lib.mode[image].splash;
        const link = lib.init.parseResourceAddress(background);
        if (link.protocol === "db:") {
          avatar.setBackgroundDB(link.href);
        } else {
          avatar.setBackgroundImage(link.href);
        }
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
            class: normalizeClass(["hidden", { "roster-entry": mode === rosterKey }]),
            key: mode,
            link: mode === rosterKey ? null : mode,
            index,
            role: "button",
            tabindex: "0",
            "aria-label": mode === rosterKey ? "将池" : unref(get).translation(mode),
            ref_for: true,
            ref_key: "nodeList",
            ref: nodeList
          }, [
            createElementVNode("div", _hoisted_2, toDisplayString(unref(get).verticalStr(mode === rosterKey ? "将池" : unref(get).translation(mode))), 1),
            _cache[0] || (_cache[0] = createElementVNode("div", { class: "avatar" }, null, -1))
          ], 10, _hoisted_1);
        }), 64)),
        entries.includes(rosterKey) ? (openBlock(), createBlock(GuozhanRoster, {
          key: 0,
          ref_key: "roster",
          ref: roster
        }, null, 512)) : createCommentVNode("", true),
        createElementVNode("aside", _hoisted_3, [
          createElementVNode("header", null, [
            _cache[1] || (_cache[1] = createElementVNode("span", null, "当前版本", -1)),
            unref(buildVersion) ? (openBlock(), createElementBlock("a", {
              key: 0,
              href: unref(commitUrl),
              target: "_blank",
              rel: "noopener"
            }, toDisplayString(unref(buildVersion).commit.slice(0, 7)), 9, _hoisted_4)) : createCommentVNode("", true),
            versionStatus.value ? (openBlock(), createElementBlock("span", _hoisted_5, toDisplayString(versionStatus.value), 1)) : createCommentVNode("", true)
          ]),
          unref(buildVersion) ? (openBlock(), createElementBlock("p", {
            key: 0,
            title: unref(buildVersion).summary
          }, toDisplayString(unref(buildVersion).summary), 9, _hoisted_6)) : createCommentVNode("", true)
        ])
      ], 64);
    };
  }
});
export {
  _sfc_main as default
};
