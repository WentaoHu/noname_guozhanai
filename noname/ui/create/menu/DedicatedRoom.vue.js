import { ref, computed, shallowRef, nextTick, onMounted, onBeforeUnmount, watch, openBlock, createElementBlock, withModifiers, normalizeStyle, createElementVNode, unref, createBlock, Fragment, renderList, createTextVNode, toDisplayString, createCommentVNode, resolveDynamicComponent, normalizeClass, withCtx, withDirectives, vModelText } from "vue";
import "../../../../noname.js";
import _sfc_main$1 from "./RoomEditor.vue.js";
/* empty css                   */
import { lib } from "../../../library/index.js";
import { game } from "../../../game/index.js";
import { get } from "../../../get/index.js";
import { _status } from "../../../status/index.js";
const _hoisted_1 = { class: "frame" };
const _hoisted_2 = ["inert"];
const _hoisted_3 = ["aria-label", "onClick"];
const _hoisted_4 = {
  viewBox: "0 0 24 24",
  "aria-hidden": "true"
};
const _hoisted_5 = ["d"];
const _hoisted_6 = {
  key: 0,
  "aria-label": "有新消息"
};
const _hoisted_7 = ["inert"];
const _hoisted_8 = { class: "status" };
const _hoisted_9 = { class: "summary" };
const _hoisted_10 = { class: "seats" };
const _hoisted_11 = { class: "nickname" };
const _hoisted_12 = { key: 0 };
const _hoisted_13 = ["inert"];
const _hoisted_14 = ["disabled"];
const _hoisted_15 = ["disabled"];
const _hoisted_16 = ["aria-label"];
const _hoisted_17 = { key: 0 };
const _hoisted_18 = ["disabled"];
const _hoisted_19 = ["value"];
const _hoisted_20 = ["disabled"];
const _sfc_main = {
  __name: "DedicatedRoom",
  props: ["room", "editor", "open", "act"],
  setup(__props) {
    const props = __props;
    const room = props.room, editor = props.editor;
    const icons = {
      分享: "M12 16V3m-5 5 5-5 5 5M4 12v8h16v-8",
      聊天: "M3 4h18v13H10l-6 4v-4H3Z M8 10h.5m3.5 0h.5m3.5 0h.5",
      更多: "M5 12h.5m6 0h.5m6 0h.5"
    };
    const background = 'url("' + new URL(lib.assetURL + "image/background/zhulin_bg.jpg", document.baseURI).href + '")';
    const dialog = ref(), popup = ref(""), target = ref(), busy = ref(false);
    const waiting = computed(() => room.value.phase === "waiting");
    const config = computed(() => room.value.effective ?? room.value.settings);
    const deck = computed(() => lib.mode.guozhan.connect.connect_guozhan_mode.item[config.value.guozhan_mode]);
    const unapplied = computed(() => room.value.appliedRevision !== room.value.revision);
    const status = computed(() => {
      const r = room.value;
      if (r.saving || unapplied.value) return "等待设置生效";
      if (r.editing) return "管理员正在设置";
      if (!r.confirmed) return r.canManage ? "等待你确认开局" : "等待管理员确认";
      return r.seatIds.length < r.target ? "等待真人加入" : "即将开局";
    });
    const seats = computed(() => {
      const r = room.value;
      let vacant = r.target - r.seatIds.length;
      return Array.from({ length: 8 }, (_, slot) => {
        const player = game.connectPlayers?.[slot];
        const id = r.slots?.[slot];
        if (slot && !id) return { slot, role: vacant-- > 0 ? "待入座" : "AI 补位" };
        const me = id === r.seatId, admin = id === r.adminSeatId;
        return { slot, id, me, admin, transfer: !!id && !me && r.canManage, name: slot ? player?.nickname || id : "主机 AI", role: slot ? admin ? "管理员" : "玩家" : "主机", image: player ? getComputedStyle(player.node.avatar).backgroundImage : "none" };
      });
    });
    async function run(action) {
      if (busy.value) return;
      busy.value = true;
      try {
        await action();
      } finally {
        busy.value = false;
      }
    }
    function transfer(seat) {
      target.value = seat;
      show("移交管理");
    }
    function handoff() {
      const targetSeatId = target.value.id;
      popup.value = "";
      run(() => props.act("transfer", { targetSeatId }));
    }
    function back() {
      if (popup.value) popup.value = "";
      else if (editor.value && !editor.value.draft.state().saving) void editor.value.close();
    }
    const lobby = new URL(game.ws.url).host;
    const invite = computed(() => `无名杀-联机-国战
${get.connectNickname()}邀请你加入${room.value.roomId}房间
联机地址:${lobby}
${location.origin}/`);
    const copyLabel = ref("复制邀请");
    async function copy() {
      try {
        await navigator.clipboard.writeText(invite.value);
        copyLabel.value = "已复制";
      } catch {
        dialog.value.querySelector("textarea").select();
        copyLabel.value = "请长按复制";
      }
    }
    const messages = ref(), input = ref(), text = ref(""), unread = ref(false), history = shallowRef([]);
    function scrollChat() {
      nextTick(() => {
        if (messages.value) messages.value.scrollTop = messages.value.scrollHeight;
      });
    }
    function show(name) {
      popup.value = name;
      if (name === "聊天") {
        history.value = lib.chatHistory.slice();
        unread.value = false;
        nextTick(() => input.value?.focus());
        scrollChat();
      }
    }
    function sendChat() {
      if (!text.value) return;
      if (!get.is.banWords(text.value)) game.send("chat", game.onlineID, text.value);
      text.value = "";
      input.value.focus();
    }
    function receiveChat(entry) {
      if (popup.value !== "聊天") {
        unread.value = true;
        return;
      }
      history.value = [...history.value, entry];
      scrollChat();
    }
    function detachChat() {
      if (_status.addChatEntry === receiveChat) delete _status.addChatEntry;
    }
    function sync() {
      if (waiting.value) {
        receiveChat._origin = dialog.value;
        _status.addChatEntry = receiveChat;
        if (popup.value === "移交管理" && !seats.value.some((s) => s.transfer && s.id === target.value.id)) popup.value = "";
      } else {
        popup.value = "";
        detachChat();
      }
      if (waiting.value || editor.value) {
        if (!dialog.value.open) dialog.value.showModal();
      } else dialog.value.close();
    }
    const viewport = shallowRef({});
    function resizeSheet() {
      const vv = window.visualViewport;
      if (vv) viewport.value = { top: vv.offsetTop + "px", height: vv.height + "px" };
    }
    onMounted(() => {
      sync();
      resizeSheet();
      window.visualViewport?.addEventListener("resize", resizeSheet);
      window.visualViewport?.addEventListener("scroll", resizeSheet);
    });
    onBeforeUnmount(() => {
      window.visualViewport?.removeEventListener("resize", resizeSheet);
      window.visualViewport?.removeEventListener("scroll", resizeSheet);
    });
    watch([room, editor], sync, { flush: "post" });
    onBeforeUnmount(detachChat);
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("dialog", {
        ref_key: "dialog",
        ref: dialog,
        class: "ds-room",
        "aria-label": "国战房间",
        style: normalizeStyle({ "--bamboo": background }),
        onTouchstart: _cache[6] || (_cache[6] = withModifiers(() => {
        }, ["stop"])),
        onTouchmove: _cache[7] || (_cache[7] = withModifiers(() => {
        }, ["stop"])),
        onTouchend: _cache[8] || (_cache[8] = withModifiers(() => {
        }, ["stop"])),
        onWheel: _cache[9] || (_cache[9] = withModifiers(() => {
        }, ["stop"])),
        onClick: _cache[10] || (_cache[10] = withModifiers(() => {
        }, ["stop"])),
        onKeydown: _cache[11] || (_cache[11] = withModifiers(() => {
        }, ["stop"])),
        onCancel: withModifiers(back, ["prevent"])
      }, [
        createElementVNode("section", _hoisted_1, [
          unref(editor) ? (openBlock(), createBlock(_sfc_main$1, {
            key: 0,
            editor: unref(editor),
            room: unref(room),
            act: __props.act
          }, null, 8, ["editor", "room", "act"])) : waiting.value ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [
            createElementVNode("header", {
              inert: !!popup.value
            }, [
              _cache[12] || (_cache[12] = createElementVNode("h1", null, "国战房间", -1)),
              createElementVNode("nav", null, [
                (openBlock(), createElementBlock(Fragment, null, renderList(icons, (path, label) => {
                  return createElementVNode("button", {
                    key: label,
                    "aria-label": label,
                    onClick: ($event) => show(label)
                  }, [
                    (openBlock(), createElementBlock("svg", _hoisted_4, [
                      createElementVNode("path", { d: path }, null, 8, _hoisted_5)
                    ])),
                    createTextVNode(toDisplayString(label) + " ", 1),
                    label === "聊天" && unread.value ? (openBlock(), createElementBlock("i", _hoisted_6)) : createCommentVNode("", true)
                  ], 8, _hoisted_3);
                }), 64))
              ])
            ], 8, _hoisted_2),
            createElementVNode("main", {
              class: "stage",
              inert: !!popup.value
            }, [
              createElementVNode("section", null, [
                createElementVNode("strong", _hoisted_8, toDisplayString(status.value), 1),
                createElementVNode("section", _hoisted_9, "真人 " + toDisplayString(unref(room).seatIds.length) + " / " + toDisplayString(unref(room).target) + " · " + toDisplayString(deck.value) + " · 候选 " + toDisplayString(config.value.choice_num) + " 将", 1)
              ]),
              createElementVNode("section", _hoisted_10, [
                (openBlock(true), createElementBlock(Fragment, null, renderList(seats.value, (seat) => {
                  return openBlock(), createBlock(resolveDynamicComponent(seat.transfer ? "button" : "section"), {
                    key: seat.slot,
                    class: normalizeClass(["seat", { me: seat.me, filled: seat.name, empty: !seat.name }]),
                    "data-n": "0" + (seat.slot + 1),
                    style: normalizeStyle({ "--pic": seat.image }),
                    onClick: ($event) => seat.transfer && transfer(seat)
                  }, {
                    default: withCtx(() => [
                      seat.name ? (openBlock(), createElementBlock("span", {
                        key: 0,
                        class: normalizeClass(["tag", { admin: seat.admin }])
                      }, toDisplayString(seat.role), 3)) : createCommentVNode("", true),
                      createElementVNode("span", _hoisted_11, toDisplayString(seat.name || seat.role) + toDisplayString(seat.me ? " · 我" : ""), 1)
                    ]),
                    _: 2
                  }, 1032, ["class", "data-n", "style", "onClick"]);
                }), 128))
              ]),
              seats.value.some((s) => s.transfer) ? (openBlock(), createElementBlock("small", _hoisted_12, "点击其他真人座位可移交管理")) : createCommentVNode("", true)
            ], 8, _hoisted_7),
            createElementVNode("footer", {
              inert: !!popup.value
            }, [
              createElementVNode("small", null, "第 " + toDisplayString(unref(room).generation) + " 局 · 八人国战 · " + toDisplayString(unref(room).confirmed ? "满员自动开局" : "等待确认"), 1),
              createElementVNode("button", {
                disabled: busy.value,
                onClick: _cache[0] || (_cache[0] = ($event) => run(__props.open))
              }, [
                _cache[13] || (_cache[13] = createElementVNode("svg", {
                  viewBox: "0 0 24 24",
                  "aria-hidden": "true"
                }, [
                  createElementVNode("path", { d: "M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6h4V4ZM13 14v6h4v-6Z" })
                ], -1)),
                createTextVNode(toDisplayString(unref(room).canManage ? "房间设置" : "查看设置"), 1)
              ], 8, _hoisted_14),
              unref(room).canEdit && !unref(room).confirmed ? (openBlock(), createElementBlock("button", {
                key: 0,
                class: "primary",
                disabled: busy.value || unref(room).editing || unapplied.value,
                onClick: _cache[1] || (_cache[1] = ($event) => run(() => __props.act("confirm")))
              }, "确认开局", 8, _hoisted_15)) : createCommentVNode("", true)
            ], 8, _hoisted_13),
            popup.value ? (openBlock(), createElementBlock("section", {
              key: 0,
              class: "veil",
              style: normalizeStyle(viewport.value),
              onClick: withModifiers(back, ["self"])
            }, [
              createElementVNode("section", {
                class: "sheet",
                role: "dialog",
                "aria-label": popup.value
              }, [
                createElementVNode("header", null, [
                  createElementVNode("h2", null, toDisplayString(popup.value), 1),
                  createElementVNode("button", { onClick: back }, "返回")
                ]),
                popup.value === "聊天" ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
                  createElementVNode("section", {
                    class: "messages",
                    ref_key: "messages",
                    ref: messages,
                    role: "log"
                  }, [
                    !history.value.length ? (openBlock(), createElementBlock("small", _hoisted_17, "暂无消息")) : createCommentVNode("", true),
                    (openBlock(true), createElementBlock(Fragment, null, renderList(history.value, ([sender, text2], i) => {
                      return openBlock(), createElementBlock("p", { key: i }, [
                        createElementVNode("b", null, toDisplayString(sender), 1),
                        createTextVNode(" " + toDisplayString(text2), 1)
                      ]);
                    }), 128))
                  ], 512),
                  createElementVNode("form", {
                    onSubmit: withModifiers(sendChat, ["prevent"])
                  }, [
                    withDirectives(createElementVNode("input", {
                      ref_key: "input",
                      ref: input,
                      "onUpdate:modelValue": _cache[2] || (_cache[2] = ($event) => text.value = $event),
                      "aria-label": "聊天消息",
                      placeholder: "输入消息",
                      maxlength: "200"
                    }, null, 512), [
                      [
                        vModelText,
                        text.value,
                        void 0,
                        { trim: true }
                      ]
                    ]),
                    createElementVNode("button", {
                      class: "primary",
                      disabled: !text.value
                    }, "发送", 8, _hoisted_18)
                  ], 32)
                ], 64)) : popup.value === "更多" ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [
                  createElementVNode("p", null, "大厅 " + toDisplayString(unref(lobby)), 1),
                  createElementVNode("button", {
                    onClick: _cache[3] || (_cache[3] = ($event) => show("退出联机"))
                  }, "退出联机")
                ], 64)) : popup.value === "分享" ? (openBlock(), createElementBlock(Fragment, { key: 2 }, [
                  createElementVNode("textarea", {
                    readonly: "",
                    "aria-label": "邀请内容",
                    onClick: _cache[4] || (_cache[4] = ($event) => $event.target.select()),
                    value: invite.value
                  }, null, 8, _hoisted_19),
                  createElementVNode("button", { onClick: copy }, toDisplayString(copyLabel.value), 1)
                ], 64)) : popup.value === "退出联机" ? (openBlock(), createElementBlock(Fragment, { key: 3 }, [
                  _cache[14] || (_cache[14] = createElementVNode("p", null, "确定离开当前房间？", -1)),
                  createElementVNode("button", {
                    onClick: _cache[5] || (_cache[5] = ($event) => unref(game).exitOnlineRoom())
                  }, "确认退出")
                ], 64)) : (openBlock(), createElementBlock(Fragment, { key: 4 }, [
                  createElementVNode("p", null, "将管理员权限移交给 " + toDisplayString(target.value.name) + "（" + toDisplayString(target.value.id) + "）？", 1),
                  createElementVNode("button", {
                    class: "primary",
                    disabled: busy.value,
                    onClick: handoff
                  }, "确认移交", 8, _hoisted_20)
                ], 64))
              ], 8, _hoisted_16)
            ], 4)) : createCommentVNode("", true)
          ], 64)) : createCommentVNode("", true)
        ])
      ], 36);
    };
  }
};
export {
  _sfc_main as default
};
