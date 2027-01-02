import "../../noname.js";
import { lib } from "../library/index.js";
import { get } from "../get/index.js";
import { game } from "../game/index.js";
import { ui } from "./index.js";
const factions = {
  wu: [0, "#63ffac"],
  han: [1, "#ffcd54"],
  wei: [2, "#62bcff"],
  jin: [3, "#c794ff"],
  shu: [4, "#ff674d"],
  qun: [5, "#d7dae2"]
};
const weapons = {
  guanshi: ["chop", "#ffcd80"],
  qinglong: ["sweep", "#89f5cd"],
  fangtian: ["sweep", "#ffdb87"],
  sanjian: ["sweep", "#bcecff"],
  zhangba: ["thrust", "#ffe1a2"],
  qinggang: ["thrust", "#bcdfff"],
  cixiong: ["cross", "#fff2c7"],
  hanbing: ["thrust", "#98efff"],
  qilin: ["bow", "#ffdf90"],
  zhuge: ["volley", "#f9c982"],
  zhuque: ["fan", "#ff9a65"],
  wuxinghelingshan: ["fan", "#bcfaff"],
  wutiesuolian: ["chain", "#b9d3ff"],
  wuliu: ["sweep", "#adf9dc"],
  jilinqianyi: ["cross", "#ceaaff"],
  gz_han_chixiao: ["thrust", "#ff9253"],
  feilongduofeng: ["cross", "#ffe485"],
  gz_hj_dragon_phoenix: ["cross", "#ffe485"],
  gz_hj_shenshou_sizhao: ["thrust", "#e2ccff"]
};
const royal = /* @__PURE__ */ new Set(["gz_han_chixiao", "feilongduofeng", "gz_hj_dragon_phoenix", "gz_hj_shenshou_sizhao", "jilinqianyi"]);
const activeEquipment = /* @__PURE__ */ new WeakMap();
let activeDecree;
function findEquipmentSkill(player, skill) {
  const source = lib.skill[skill]?.sourceSkill ?? skill;
  return [...player.getVEquips(1), ...player.getVEquips(2), ...player.getVEquips(5)].find((card) => {
    const skills = get.info(card, false)?.skills;
    return skills && game.expandSkills(skills.slice()).includes(source);
  });
}
function canAnimate(player) {
  return lib.config.animation && !lib.config.low_performance && ui.arena?.contains(player) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof player.animate === "function";
}
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
function createCue(type, color) {
  const cue = ui.create.div(type);
  cue.setAttribute("aria-hidden", "true");
  cue.style.setProperty("--ink", color);
  document.documentElement.appendChild(cue);
  return cue;
}
function play(cue, duration, layout) {
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(document.documentElement);
  observer.observe(ui.arena);
  const animation = cue.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.78 }, { opacity: 0 }], {
    duration,
    fill: "both"
  });
  const cleanup = () => {
    observer.disconnect();
    cue.remove();
  };
  animation.finished.then(cleanup, cleanup);
  return () => animation.cancel();
}
function place(cue, x, y, size) {
  Object.assign(cue.style, { left: x + "px", top: y + "px", width: size + "px", height: size + "px", fontSize: size + "px" });
}
function placeEquipment(cue, player) {
  const rect = player.getBoundingClientRect();
  const w = innerWidth, h = innerHeight;
  const size = Math.min(164, w * 0.32, h * 0.3, rect.width * 1.35);
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const dx = w / 2 - cx, dy = h / 2 - cy;
  const distance = Math.max(1, Math.hypot(dx, dy));
  const offset = Math.min(distance, size * 0.85);
  const x = clamp(cx + dx * offset / distance, size * 0.65 + 3, w - size * 0.65 - 3);
  const y = clamp(cy + dy * offset / distance, size * 0.64 + 3, h - size * 0.8 - 3);
  place(cue, x - size / 2, y - size / 2, size);
}
function placeDecree(cue) {
  const w = innerWidth, h = innerHeight;
  const seats = game.players.map((p) => p.getBoundingClientRect());
  let size = Math.min(w * 0.47, h * 0.39, 264);
  const top = Math.max(
    0,
    ...seats.filter((r) => r.left < w / 2 + size * 0.52 && r.right > w / 2 - size * 0.52 && r.top < h * 0.4).map((r) => r.bottom)
  );
  const hand = ui.handcards1?.getBoundingClientRect();
  const bottom = hand?.top > h * 0.55 ? hand.top : h * 0.84;
  const gap = bottom - top;
  size = Math.min(size, Math.max(78, gap * 0.77));
  const y = gap >= size * 1.2 ? clamp(h * 0.49, top + size * 0.57, bottom - size * 0.63) : (top + bottom) / 2;
  place(cue, (w - size) / 2, y - size * 0.53, size);
}
function pulse(cue, delay) {
  ui.create.div(".card-fx-ring", cue).animate(
    [
      { transform: "scale(.2)", opacity: 0 },
      { opacity: 0.86, offset: 0.15 },
      { transform: "scale(1.22)", opacity: 0 }
    ],
    { duration: 610, delay, fill: "both", easing: "ease-out" }
  );
}
function animateWeapon(cue, art, motion, special) {
  const frames = {
    chop: [
      "translateY(10%) rotate(0deg) scale(.6)",
      "translateY(-9%) rotate(-320deg)",
      "translateY(-12%) rotate(-311deg)",
      "translateY(9%) rotate(-396deg)",
      "rotate(-378deg)"
    ],
    sweep: ["translateX(-15%) rotate(112deg) scale(.6)", "rotate(72deg)", "rotate(60deg)", "translateX(9%) rotate(-38deg)", "rotate(-20deg)"],
    thrust: ["scale(.45)", "translate(13%,-13%)", "translate(16%,-16%)", "translate(-13%,13%) scale(1.06)", "scale(.97)"],
    cross: ["rotate(58deg) scale(.4)", "rotate(42deg)", "rotate(35deg)", "rotate(-35deg)", "rotate(-15deg)"],
    bow: ["scale(.48)", "scale(.98)", "scaleX(.8)", "scaleX(1.07)", "scale(.93)"],
    volley: ["scale(.48)", "scale(.98)", "translateX(5%)", "translateX(-9%)", "scale(.94)"],
    fan: ["rotate(-70deg) scaleX(.1)", "rotate(-23deg) scaleX(.6)", "rotate(-15deg)", "rotate(32deg)", "rotate(10deg)"],
    chain: ["scale(.4)", "rotate(180deg)", "rotate(215deg)", "rotate(360deg) scale(1.1)", "rotate(360deg)"]
  };
  const offsets = [0, 0.39, 0.51, 0.66, 1];
  const duration = motion === "chop" ? 1690 : 1350;
  const transforms = frames[motion].map((transform, i) => ({ transform, offset: offsets[i], easing: "ease-out" }));
  art.animate(transforms, { duration, fill: "both" });
  if (special || motion === "cross") {
    const echo = art.cloneNode();
    echo.classList.add("card-fx-echo");
    cue.prepend(echo);
    echo.animate(
      transforms.map((frame) => ({ ...frame, transform: "scaleX(-1) " + frame.transform })),
      { duration, delay: 85, fill: "both" }
    );
  }
  if (motion === "bow" || motion === "volley") {
    for (let i = 0; i < (motion === "volley" ? 3 : 1); i++) {
      ui.create.div(".card-fx-bolt", cue).animate(
        [
          { transform: "rotate(-35deg) translateX(50%)", opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: "rotate(-35deg) translateX(-85%)", opacity: 0 }
        ],
        { duration: 330, delay: 535 + i * 130, fill: "both" }
      );
    }
  }
  pulse(cue, duration * 0.58);
  if (special) pulse(cue, duration * 0.43);
  return duration;
}
function showWeaponEffect(player, [info, title, weaponId]) {
  if (!canAnimate(player)) return false;
  const name = info[2];
  const equipment = Array.from(player.node.equips.children).find((node) => {
    const vcard = node[node.cardSymbol];
    return weaponId != null ? vcard?.vcardID === weaponId : (vcard?.name ?? node.name) === name;
  });
  if (!equipment) return false;
  const box = equipment.getBoundingClientRect();
  if (!box.width || !box.height || box.right <= 0 || box.left >= innerWidth || box.bottom <= 0 || box.top >= innerHeight) return false;
  const armor = lib.card[name]?.subtype === "equip2";
  const treasure = lib.card[name]?.subtype === "equip5";
  const [motion, color] = treasure ? ["treasure", "#ffda77"] : armor ? ["guard", "#d3f6ff"] : weapons[name] ?? ["sweep", "#ffe6b0"];
  activeEquipment.get(player)?.();
  const cue = createCue(".weapon-effect-cue", color);
  cue.dataset.family = motion;
  const art = ui.create.div(".card-fx-art", cue);
  const path = name === "guanshi" ? "cardEffects/guanshi.webp" : "card/" + name + ".png";
  const url = 'url("' + lib.assetURL + "image/" + path + '")';
  art.style.backgroundImage = url;
  const label = ui.create.div(".weapon-effect-name", cue);
  label.textContent = lib.translate[name] || title;
  label.animate([{ transform: "translateY(.4em)" }, { transform: "translateY(-.15em)" }], { duration: 1450, fill: "both" });
  equipment.animate(
    [{ filter: "brightness(1)" }, { filter: "brightness(2) drop-shadow(0 0 5px " + color + ")", offset: 0.26 }, { filter: "brightness(1)" }],
    { duration: 720 }
  );
  if (armor) {
    art.style.maskImage = url;
    art.classList.add("card-fx-guard");
    art.animate([{ transform: "scale(.65)" }, { transform: "scale(.96)", offset: 0.28 }, { transform: "scale(1)" }], { duration: 1400 });
  }
  if (treasure) {
    art.animate(
      [
        { transform: "scale(.54) translateY(18%)" },
        { transform: "scale(.92) translateY(-6%)", offset: 0.32, filter: "brightness(1.55) drop-shadow(0 0 9px #ffcc59)" },
        { transform: "scale(.9)" }
      ],
      { duration: 1450 }
    );
    pulse(cue, 230);
  }
  const duration = armor || treasure ? 1450 : animateWeapon(cue, art, motion, royal.has(name));
  activeEquipment.set(
    player,
    play(cue, duration, () => placeEquipment(cue, player))
  );
  return true;
}
function showFactionTrickEffect(player, [info, faction]) {
  if (!canAnimate(player) || !factions[faction]) return false;
  activeDecree?.();
  const [index, color] = factions[faction];
  const cue = createCue(".faction-trick-effect", color);
  const art = ui.create.div(".card-fx-art", cue);
  art.style.backgroundImage = 'url("' + lib.assetURL + 'image/cardEffects/factions.webp")';
  art.style.backgroundPosition = index % 3 * 50 + "% " + Math.floor(index / 3) * 100 + "%";
  art.animate(
    [
      { transform: "scale(.64)" },
      { transform: "scale(1.05)", offset: 0.38 },
      { transform: "scale(.98)", offset: 0.6 },
      { transform: "scale(1)" }
    ],
    { duration: 850, fill: "both", easing: "ease-out" }
  );
  pulse(cue, 320);
  const title = ui.create.div(".faction-trick-name", cue);
  Array.from(get.translation(info[2])).forEach((letter, i) => {
    const glyph = document.createElement("span");
    glyph.textContent = letter;
    title.appendChild(glyph);
    glyph.animate(
      [
        { opacity: 0, transform: "translateY(-.28em) scale(1.32)" },
        { opacity: 1, transform: "scale(1)" }
      ],
      { duration: 210, delay: 510 + i * 278, easing: "ease-out", fill: "both" }
    );
  });
  activeDecree = play(cue, 3310, () => placeDecree(cue));
  return true;
}
export {
  findEquipmentSkill,
  showFactionTrickEffect,
  showWeaponEffect
};
