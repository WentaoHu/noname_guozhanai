import "../../../../noname.js";
import { shallowRef, createApp } from "vue";
import _sfc_main from "./DedicatedRoom.vue.js";
import { createRoomSettingsDraft } from "./roomSettingsDraft.js";
import { game } from "../../../game/index.js";
import { ui } from "../../index.js";
let session;
function receiveRoomSettings(packet) {
  if (packet.projection && packet.snapshot?.roomId === game.roomId) {
    session?.dispose();
    session = connect(game.ws, packet.projection);
  }
  session?.receive(packet);
}
function connect(socket, projection) {
  let snapshot, menu, opening, disposed, app, root;
  const room = shallowRef();
  const editor = shallowRef();
  function mount() {
    if (app) return;
    root = document.createElement("section");
    document.body.appendChild(root);
    app = createApp(_sfc_main, { room, editor, open, act });
    app.mount(root);
  }
  function unmount() {
    app?.unmount();
    root?.remove();
    app = root = void 0;
  }
  const pending = /* @__PURE__ */ new Map();
  function createRequestId() {
    return crypto.getRandomValues(new Uint32Array(4)).join("-");
  }
  function send(action, fields = {}) {
    if (disposed || game.ws !== socket || socket.readyState !== WebSocket.OPEN) return Promise.reject();
    const { instanceId, roomKey, roomId, generation, revision, editId } = snapshot;
    const command = {
      instanceId,
      roomKey,
      roomId,
      generation,
      baseRevision: revision,
      editId,
      requestId: createRequestId(),
      ...fields,
      action
    };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(command.requestId);
        reject();
      }, 6e4);
      pending.set(command.requestId, { resolve, reject, timer });
      game.send("dsSettings", JSON.stringify(command));
    });
  }
  async function act(action, fields) {
    try {
      const result = await send(action, fields);
      if (!result.ok && !disposed) {
        const { code } = result.error;
        alert(code === "REVISION_CONFLICT" ? "设置版本已变更，请重新打开" : "操作未受理，请重新查看房间设置");
      }
      return result.ok;
    } catch {
      if (!disposed) alert("未收到受理回执，请重新查看房间状态");
      return false;
    }
  }
  async function open() {
    if (opening || menu || disposed) return;
    opening = true;
    try {
      if (snapshot.canEdit && !snapshot.editId && !await act("beginEdit")) return;
      if (disposed || snapshot.rejoinRequired || snapshot.phase === "starting") return;
      const draft = createRoomSettingsDraft({
        projection,
        snapshot,
        context: snapshot,
        createRequestId,
        async submit(request) {
          const result = await send("commit", request);
          if (result.ok) result.value.application = result.value.status;
          else if (result.snapshot) result.value = { snapshot: result.snapshot };
          return result;
        },
        async release(request) {
          if (disposed || request.editId !== snapshot.editId) return;
          return act("cancel", request);
        }
      });
      menu = editor.value = {
        draft,
        fields: projection.fields,
        async close() {
          if (menu !== this || opening) return;
          opening = true;
          menu = editor.value = void 0;
          try {
            await draft.cancel();
          } finally {
            opening = false;
          }
        }
      };
    } finally {
      opening = false;
    }
  }
  function dispose() {
    disposed = true;
    unmount();
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject();
    }
    pending.clear();
    void menu?.close();
  }
  socket.addEventListener("close", dispose, { once: true });
  function receive(packet) {
    if (disposed || socket !== game.ws) return;
    if (snapshot && packet.snapshot && packet.snapshot.roomId !== snapshot.roomId) return;
    const request = pending.get(packet.requestId);
    if (request) {
      pending.delete(packet.requestId);
      clearTimeout(request.timer);
      request.resolve(packet.result);
    }
    const next = packet.snapshot;
    if (!next || next.roomId !== game.roomId || next.epoch < snapshot?.epoch) return;
    const previous = snapshot;
    snapshot = room.value = next;
    if (next.rejoinRequired) {
      void menu?.close();
      alert("设置已保存，等待房正在重建。请返回大厅重新加入新房间。");
      game.send("dsSettingsSeen", packet.nonce);
      return;
    }
    mount();
    if (next.phase !== "waiting") {
      if (!ui.roomInfo?.isConnected) ui.create.roomInfo(open);
      ui.roomInfo.textContent = next.holdGeneration === next.generation + 1 ? "下局已暂停" : "房间设置";
    }
    if (!menu) return;
    if (request && packet.result.ok && packet.result.value.status === "applied") {
      if (previous.phase !== next.phase) void menu.close();
      return;
    }
    if (previous.canManage !== next.canManage || previous.phase !== next.phase || previous.editId !== next.editId) {
      void menu.close();
    } else {
      menu.draft.update(next, next);
    }
  }
  return { receive, dispose };
}
export {
  receiveRoomSettings
};
