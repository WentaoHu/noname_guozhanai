import "../../../../noname.js";
import { canEnableJin } from "../../../../mode/guozhan/src/pool.js";
import { isHanjinDeck } from "../../../../mode/guozhan/src/info/hanjinPile.js";
import { createMenu, createConfig, clickSwitcher, clickToggle } from "./index.js";
import { startMenu } from "./pages/startMenu.js";
import { characterPackMenu } from "./pages/characterPackMenu.js";
import { cardPackMenu } from "./pages/cardPackMenu.js";
import { createRoomSettingsDraft } from "./roomSettingsDraft.js";
import { ui } from "../../index.js";
const jinPath = "guozhanPool.factions.jin";
const adaptationPath = "guozhanPool.hanjinAdaptation";
const errorLabels = {
  APPLY_FAILED: "配置应用失败",
  FORBIDDEN: "编辑权限已丢失",
  NO_PAIRS: "当前将池无法为八席配将",
  READ_ONLY: "此设置只读",
  REVISION_CONFLICT: "房间设置版本冲突，请关闭并重新打开",
  STALE_ROOM: "房间已变更",
  TRANSPORT_FAILED: "未收到保存结果，可以重试",
  WRITE_FAILED: "保存失败，可以重试"
};
let activeMenu;
function mountDedicatedSettingsMenu({ parent = ui.window, onClose, management, ...options }) {
  void activeMenu?.close();
  const draft = createRoomSettingsDraft(options);
  const { fields, catalogs } = draft.projection();
  let state = draft.state();
  let popupCleanup;
  let disposed = false;
  const controls = /* @__PURE__ */ new Map();
  const labels = /* @__PURE__ */ new Map();
  const previousFocus = document.activeElement;
  const container = ui.create.div(".menu-container.dedicated-settings-container", parent, () => {
    void close();
  });
  const { menu, pages } = createMenu(true, ["模式", "武将", "卡牌"], {
    position: container,
    close: () => {
      void close();
    }
  });
  menu.classList.add("dedicated-settings-menu");
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-label", "房间设置");
  const popup = ui.create.div(".popup-container.dedicated-settings-popup.hidden", container, (event) => {
    if (event.target === popup || event.target.parentNode === popup.firstChild && popup.firstChild?.classList.contains("menu")) {
      closePopup();
    }
    event.stopPropagation();
  });
  function closePopup() {
    popupCleanup?.();
    popupCleanup = void 0;
    popup.classList.add("hidden");
    popup.replaceChildren();
  }
  function showPopup(content, cleanup) {
    closePopup();
    popupCleanup = cleanup;
    popup.appendChild(content);
    popup.classList.remove("hidden");
  }
  function draftRestriction(path) {
    const deck = draft.get("guozhan_mode");
    if (path === jinPath && !canEnableJin(draft.get("guozhanPool") ?? {}, deck)) {
      return "晋仅在汉晋应变牌堆且启用应变时可用";
    }
    if (path === adaptationPath && deck !== "hanjin") return "汉晋应变开关仅适用于汉晋应变牌堆";
    if (path === "bannedcards" && isHanjinDeck(deck)) return "汉晋固定牌堆保留禁卡偏好，组牌时不按此列表过滤";
    if (path.startsWith("guozhanPool.hanjinLordDisabled.") && !isHanjinDeck(deck)) return "君主装备偏好仅适用于汉晋牌堆";
  }
  function supports(path, member) {
    return Object.hasOwn(fields, path) && (member === void 0 || catalogs[fields[path].catalog]?.includes(member));
  }
  function control(config, path, member) {
    const field = fields[path];
    labels.set(path, config.name);
    const read = (value) => {
      if (member !== void 0) return value?.includes(member) ?? false;
      if (path.startsWith("guozhanPool.hanjinLordDisabled.")) return value ?? false;
      return value;
    };
    const items = typeof config.item === "function" ? config.item() : config.item;
    const item = items && Object.fromEntries(Object.entries(items).filter(([id]) => field.values?.includes(id)));
    const initial = read(draft.get(path));
    const init = item && !Object.hasOwn(item, initial) ? void 0 : initial;
    const wrapper = ui.create.div(".dedicated-setting");
    wrapper.dataset.settingPath = path;
    if (member !== void 0) wrapper.dataset.settingMember = member;
    const row = createConfig({
      name: "",
      item,
      init,
      noIntro: true,
      openSwitcher: showPopup,
      onclick(value) {
        if (member !== void 0) {
          const list = draft.get(path) ?? [];
          value = value ? [...list, member] : list.filter((id) => id !== member);
        }
        return draft.set(path, value).ok;
      }
    }, wrapper);
    row.prepend(document.createTextNode(config.name));
    row.tabIndex = 0;
    row.setAttribute("role", item ? "button" : "switch");
    row.setAttribute("aria-label", config.name);
    row.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      (item ? clickSwitcher : clickToggle).call(row);
    });
    const note = ui.create.div(".dedicated-setting-note", wrapper);
    const refresh = () => {
      const value = read(draft.get(path));
      const disabled = !state.canEdit || state.saving || !field.writable;
      row.classList.toggle("disabled", disabled);
      row.setAttribute("aria-disabled", String(disabled));
      const format = (input) => item ? item[input] ?? input ?? "未提供" : input == null ? "未提供" : input ? "开启" : "关闭";
      if (item) {
        row._link.current = value;
        row._link.choosing.textContent = format(value);
      } else {
        row.classList.toggle("on", value === true);
        row.setAttribute("aria-checked", String(value === true));
      }
      const effective = read(path.split(".").reduce((value2, key) => value2?.[key], state.snapshot.effective));
      const restriction = state.snapshot.restrictions?.[path] || field.reason;
      const preview = draftRestriction(path);
      note.textContent = [
        state.snapshot.temporaryPaths?.includes(path) && "房间临时覆盖",
        state.changedPaths.includes(path) && "草稿已修改",
        state.changedPaths.includes(path) && field.apply === "rebuild" && "保存后可能需要重入",
        !field.writable && "此项不可编辑",
        value == null && !item && "未提供",
        restriction && `房间限制：${restriction}`,
        preview && `草稿限制：${preview}`,
        effective != null && (effective !== value || restriction) && `${state.snapshot.appliedRevision === state.snapshot.revision ? "房间生效值" : "保存版本的有效值"}：${format(effective)}`
      ].filter(Boolean).join(" · ");
      note.hidden = !note.textContent;
    };
    controls.set(wrapper, refresh);
    refresh();
    return wrapper;
  }
  function showCardOptions(name, entries) {
    const content = ui.create.div(".dedicated-settings-detail");
    const title = document.createElement("h3");
    title.textContent = name;
    content.appendChild(title);
    const rows = entries.filter(([, path, id]) => supports(path, id)).map(([label, path, id]) => {
      const row = control({ name: label }, path, id);
      content.appendChild(row);
      return row;
    });
    if (!rows.length) return;
    const back = button("返回", content, closePopup);
    showPopup(content, () => rows.forEach((row) => controls.delete(row)));
    back.focus();
  }
  function button(text, target, listener) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = text;
    node.addEventListener("click", listener);
    target.appendChild(node);
    return node;
  }
  const settings = { get: draft.get, catalogs, supports, control, showCardOptions };
  startMenu(true, { ...settings, page: pages[0] });
  const refreshCharacters = characterPackMenu(true, { ...settings, page: pages[1] });
  const refreshCards = cardPackMenu(true, { ...settings, page: pages[2] });
  const footer = ui.create.div(".dedicated-settings-footer", menu);
  const status = ui.create.div(".dedicated-settings-status", footer);
  status.setAttribute("role", "status");
  const actions = ui.create.div(".dedicated-settings-actions", footer);
  management?.(actions, button);
  const cancel = button("取消", actions, () => {
    void close();
  });
  const save = button("保存设置", actions, () => {
    void draft.commit();
  });
  function render() {
    state = draft.state();
    if (state.invalidated || state.closed) {
      void close();
      return;
    }
    if (state.saving || !state.canEdit) closePopup();
    controls.forEach((refresh) => refresh());
    refreshCharacters();
    refreshCards();
    save.hidden = cancel.hidden = !state.canEdit;
    const confirm = actions.querySelector("[data-confirm]");
    if (confirm) confirm.disabled = state.saving || !!state.changedPaths.length || state.conflicted;
    save.disabled = state.saving || !state.changedPaths.length || state.conflicted;
    const { snapshot, error, application } = state;
    const pathLabel = labels.get(error?.path) ?? fields[error?.path]?.label;
    const message = error && (errorLabels[error.code] || "请检查设置后重试");
    status.textContent = [
      `版本 ${snapshot.revision}`,
      management && (snapshot.canManage ? "管理员 " + snapshot.seatId : "我的席位 " + snapshot.seatId + " · 管理员 " + snapshot.adminSeatId),
      management && snapshot.phase === "waiting" && !snapshot.confirmed && "等待确认",
      management && snapshot.holdGeneration === snapshot.generation + 1 && "已受理，下局等待确认",
      message && [message, pathLabel, error.revision != null && `当前版本 ${error.revision}`].filter(Boolean).join(" · "),
      state.saving && "正在保存",
      application === "rejoinRequired" && "已保存，需重新加入房间",
      snapshot.revision !== snapshot.appliedRevision && "已保存，尚未生效",
      application === "applied" && snapshot.revision === snapshot.appliedRevision && "设置已生效",
      !state.canEdit && "只读"
    ].filter(Boolean).join(" · ");
  }
  const unsubscribe = draft.subscribe(render);
  async function close() {
    if (disposed) return;
    disposed = true;
    unsubscribe();
    closePopup();
    container.remove();
    if (activeMenu?.element === container) activeMenu = void 0;
    if (previousFocus?.isConnected) previousFocus.focus();
    let releaseError;
    try {
      await draft.cancel();
    } catch (error) {
      releaseError = error;
    }
    onClose?.(releaseError);
  }
  container.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    if (popup.classList.contains("hidden")) void close();
    else closePopup();
  });
  const handle = { element: container, close, update: draft.update };
  activeMenu = handle;
  render();
  menu.querySelector(".online-close").focus();
  return handle;
}
export {
  mountDedicatedSettingsMenu
};
