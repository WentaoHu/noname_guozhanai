import "../../noname.js";
import { lib } from "../library/index.js";
import { ui } from "./index.js";
import { get } from "../get/index.js";
import { game } from "../game/index.js";
const portraits = /* @__PURE__ */ new WeakMap();
function canAnimate(player) {
  return lib.config.animation && !lib.config.low_performance && ui.arena?.contains(player) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof player.animate === "function";
}
function getAvatar(player, slot) {
  if (player.isUnseen(slot)) return;
  const node = slot === 1 ? player.node.avatar2 : player.node.avatar;
  if (!node?.isConnected) return;
  const rect = node.getBoundingClientRect();
  if (!rect.width || !rect.height || rect.right <= 0 || rect.left >= innerWidth || rect.bottom <= 0 || rect.top >= innerHeight) return;
  return { node, rect };
}
function finish(animation, callback) {
  animation.finished.then(callback, callback);
}
function showSkillPortrait(player, title, slot, commanderName) {
  if (!title || !canAnimate(player)) return false;
  const avatar = slot == null ? getAvatar(player, 0) ?? getAvatar(player, 1) : getAvatar(player, slot);
  if (!avatar) return false;
  const art = getComputedStyle(avatar.node).backgroundImage;
  if (art === "none") return false;
  const { rect } = avatar;
  const right = rect.left + rect.width / 2 > innerWidth / 2;
  const actionBar = document.getElementById("gz-action-bar")?.getBoundingClientRect();
  const safeEdge = right ? actionBar?.right ?? innerWidth / 2 + 87 : actionBar?.left ?? innerWidth / 2 - 87;
  const room = right ? rect.right - safeEdge - 3 : safeEdge - rect.left - 3;
  const width = Math.max(Math.min(rect.width, 146), Math.min(room, rect.width + 42, 146));
  const height = Math.max(62, Math.min(rect.height + 12, 95));
  const left = right ? rect.right - width : rect.left;
  portraits.get(player)?.remove();
  const panel = ui.create.div(".skill-portrait-effect");
  document.documentElement.appendChild(panel);
  if (commanderName) panel.classList.add("commander");
  panel.setAttribute("aria-hidden", "true");
  Object.assign(panel.style, {
    left: Math.min(Math.max(left, 4), innerWidth - width - 4) + "px",
    top: Math.min(Math.max(rect.top - 3, 4), innerHeight - height - 4) + "px",
    width: width + "px",
    height: height + "px"
  });
  portraits.set(player, panel);
  const portrait = ui.create.div(".skill-portrait-art", panel);
  portrait.style.backgroundImage = art;
  ui.create.div(".skill-portrait-frame", panel);
  const sheen = ui.create.div(".skill-portrait-sheen", panel);
  if (commanderName) ui.create.div(".skill-portrait-source", panel).textContent = commanderName;
  ui.create.div(".skill-portrait-title", panel).textContent = title;
  portrait.animate([{ transform: "scale(1.07) translateX(2px)" }, { transform: "scale(1.03)" }], { duration: 700, fill: "both" });
  sheen.animate([
    { left: "-50%", opacity: 0 },
    { left: "100%", opacity: 0.65, offset: 0.74 },
    { left: "130%", opacity: 0 }
  ], { duration: 470, delay: 55, fill: "both" });
  finish(panel.animate([
    { opacity: 0, clipPath: right ? "inset(0 0 0 85%)" : "inset(0 85% 0 0)", easing: "cubic-bezier(.2,.8,.2,1)" },
    { opacity: 1, clipPath: "inset(0)", offset: 0.2 },
    { opacity: 1, offset: 0.74, easing: "ease-in-out" },
    { opacity: 0, clipPath: "inset(0)" }
  ], { duration: 900, fill: "both" }), () => {
    panel.remove();
    if (portraits.get(player) === panel) portraits.delete(player);
  });
  return true;
}
function showCommanderPrint(player, source, slot, commanderName, cardInfo) {
  const cardName = get.translation(cardInfo[2]);
  const fallback = () => player.popup(commanderName + "·印【" + cardName + "】", "thunder", false);
  if (!canAnimate(player) || !(getAvatar(player, 0) ?? getAvatar(player, 1))) return fallback();
  game.addVideo("commanderPrintEffect", player, [source?.dataset.position ?? null, slot, commanderName, cardInfo]);
  const arena = ui.arena;
  const prompted = source && showSkillPortrait(source, "统领", slot, commanderName);
  setTimeout(() => {
    if (ui.arena !== arena || !arena.contains(player)) return;
    const avatar = getAvatar(player, 0) ?? getAvatar(player, 1);
    if (!avatar) return;
    const { rect } = avatar;
    const onRight = rect.left + rect.width / 2 > innerWidth / 2;
    const tile = ui.create.div(".commander-print-effect");
    document.documentElement.appendChild(tile);
    tile.setAttribute("aria-hidden", "true");
    tile.style.left = Math.min(Math.max(onRight ? rect.left - 73 : rect.right + 9, 4), innerWidth - 66) + "px";
    tile.style.top = Math.min(Math.max(rect.top + 3, 4), innerHeight - 92) + "px";
    ui.create.card(tile, "noclick", true).init(cardInfo);
    const ring = ui.create.div(".commander-print-ring");
    document.documentElement.appendChild(ring);
    ring.setAttribute("aria-hidden", "true");
    Object.assign(ring.style, {
      left: rect.left - 2 + "px",
      top: rect.top - 2 + "px",
      width: rect.width + 4 + "px",
      height: rect.height + 4 + "px"
    });
    finish(ring.animate([{ opacity: 0 }, { opacity: 0.95, offset: 0.34 }, { opacity: 0 }], { duration: 950, fill: "both" }), () => ring.remove());
    const stamp = ui.create.div(".commander-print-stamp", tile);
    stamp.textContent = "统领";
    stamp.animate(
      [{ opacity: 0, transform: "scale(1.5) rotate(-12deg)" }, { opacity: 1, transform: "scale(1) rotate(-6deg)" }],
      { delay: 210, duration: 150, fill: "both" }
    );
    finish(tile.animate([
      { opacity: 0, transform: "translateY(5px)" },
      { opacity: 1, offset: 0.2, transform: "translateY(0)" },
      { opacity: 1, offset: 0.78 },
      { opacity: 0 }
    ], { duration: 1e3, fill: "both" }), () => tile.remove());
  }, prompted ? source === player ? 650 : 440 : 0);
}
export {
  showCommanderPrint,
  showSkillPortrait
};
