import { defineComponent, ref, computed, nextTick, openBlock, createElementBlock, withModifiers, createElementVNode, toDisplayString, unref, Fragment, renderList, createCommentVNode } from "vue";
import "../../../noname.js";
import { progress, chapters, lessonSeats, handbook } from "./academy.js";
import { lib } from "../../library/index.js";
const _hoisted_1 = { key: 0 };
const _hoisted_2 = ["aria-pressed", "onClick"];
const _hoisted_3 = ["aria-pressed"];
const _hoisted_4 = {
  class: "preview",
  "aria-label": "预设阵容"
};
const _hoisted_5 = ["src"];
const _hoisted_6 = { key: 1 };
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "Academy",
  emits: ["start"],
  setup(__props, { expose: __expose, emit: __emit }) {
    const emit = __emit;
    const panel = ref();
    const saved = progress();
    const current = ref(saved.chapter);
    const lesson = computed(() => chapters[current.value - 1]);
    const resume = computed(() => current.value === saved.chapter ? saved.step : 0);
    function start(step) {
      panel.value?.close();
      emit("start", current.value, step);
    }
    function open(chapter = saved.chapter) {
      current.value = chapter;
      panel.value?.showModal();
      nextTick(() => panel.value?.querySelector("nav [aria-pressed=true]")?.scrollIntoView({ block: "nearest" }));
    }
    __expose({ open });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("dialog", {
        ref_key: "panel",
        ref: panel,
        class: "academy",
        "aria-label": "国战学堂",
        onTouchstart: _cache[4] || (_cache[4] = withModifiers(() => {
        }, ["stop"])),
        onTouchend: _cache[5] || (_cache[5] = withModifiers(() => {
        }, ["stop"])),
        onTouchmove: _cache[6] || (_cache[6] = withModifiers(() => {
        }, ["stop"])),
        onClick: _cache[7] || (_cache[7] = withModifiers(() => {
        }, ["stop"])),
        onKeydown: _cache[8] || (_cache[8] = withModifiers(() => {
        }, ["stop"])),
        onWheel: _cache[9] || (_cache[9] = withModifiers(() => {
        }, ["stop"]))
      }, [
        createElementVNode("header", null, [
          createElementVNode("button", {
            onClick: _cache[0] || (_cache[0] = ($event) => panel.value?.close())
          }, "‹ 返回首页"),
          _cache[10] || (_cache[10] = createElementVNode("strong", null, "国战学堂", -1)),
          createElementVNode("span", null, "已学 " + toDisplayString(unref(saved).done.length) + " / 10", 1)
        ]),
        createElementVNode("main", null, [
          createElementVNode("nav", null, [
            (openBlock(true), createElementBlock(Fragment, null, renderList(unref(chapters), (item, i) => {
              return openBlock(), createElementBlock(Fragment, {
                key: item.title
              }, [
                i === 0 || i === 4 || i === 8 ? (openBlock(), createElementBlock("small", _hoisted_1, toDisplayString(i === 0 ? "入门篇" : i === 4 ? "实战篇" : "出师篇"), 1)) : createCommentVNode("", true),
                createElementVNode("button", {
                  "aria-pressed": current.value === i + 1,
                  onClick: ($event) => current.value = i + 1
                }, toDisplayString(String(i + 1).padStart(2, "0")) + " " + toDisplayString(item.title) + " " + toDisplayString(unref(saved).done.includes(i + 1) ? "✓" : ""), 9, _hoisted_2)
              ], 64);
            }), 128)),
            createElementVNode("button", {
              "aria-pressed": !current.value,
              onClick: _cache[1] || (_cache[1] = ($event) => current.value = 0)
            }, "新手手册 · 联机", 8, _hoisted_3)
          ]),
          lesson.value ? (openBlock(), createElementBlock("section", {
            key: current.value,
            class: "lesson"
          }, [
            createElementVNode("article", null, [
              createElementVNode("small", null, "第 " + toDisplayString(current.value) + " 章 · " + toDisplayString(unref(lessonSeats)(current.value, resume.value).length) + " 人局 · 约 " + toDisplayString(lesson.value.time) + " 分钟", 1),
              createElementVNode("h2", null, toDisplayString(lesson.value.title), 1),
              createElementVNode("figure", _hoisted_4, [
                (openBlock(true), createElementBlock(Fragment, null, renderList(unref(lessonSeats)(current.value, resume.value), ([main]) => {
                  return openBlock(), createElementBlock("img", {
                    key: main,
                    src: unref(lib).assetURL + "image/guozhan/character/" + main + ".jpg",
                    alt: ""
                  }, null, 8, _hoisted_5);
                }), 128))
              ]),
              _cache[11] || (_cache[11] = createElementVNode("h3", null, "本章练习", -1)),
              createElementVNode("ol", null, [
                (openBlock(true), createElementBlock(Fragment, null, renderList(lesson.value.steps, (s) => {
                  return openBlock(), createElementBlock("li", { key: s }, toDisplayString(s), 1);
                }), 128))
              ])
            ]),
            createElementVNode("footer", null, [
              resume.value ? (openBlock(), createElementBlock("button", {
                key: 0,
                onClick: _cache[2] || (_cache[2] = ($event) => start(0))
              }, "从头练习")) : createCommentVNode("", true),
              createElementVNode("button", {
                class: "primary",
                onClick: _cache[3] || (_cache[3] = ($event) => start(resume.value))
              }, toDisplayString(resume.value ? "继续第 " + (resume.value + 1) + " 节" : unref(saved).done.includes(current.value) ? "再练一次" : "开始学习") + " ›", 1)
            ])
          ])) : (openBlock(), createElementBlock("section", _hoisted_6, [
            _cache[12] || (_cache[12] = createElementVNode("h2", null, "新手手册", -1)),
            (openBlock(true), createElementBlock(Fragment, null, renderList(unref(handbook), ([title, body]) => {
              return openBlock(), createElementBlock("article", { key: title }, [
                createElementVNode("b", null, toDisplayString(title), 1),
                createElementVNode("p", null, toDisplayString(body), 1)
              ]);
            }), 128))
          ]))
        ])
      ], 544);
    };
  }
});
export {
  _sfc_main as default
};
