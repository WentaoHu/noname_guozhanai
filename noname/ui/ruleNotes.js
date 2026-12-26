import "../../noname.js";
import { lib } from "../library/index.js";
import { get } from "../get/index.js";
import { game } from "../game/index.js";
function createNoteList() {
  const list = document.createElement("div");
  list.className = "rule-notes-list";
  return list;
}
function addNote(list, titleText, bodyText) {
  const entry = document.createElement("section");
  const title = document.createElement("h3");
  const body = document.createElement("p");
  title.textContent = titleText;
  body.textContent = bodyText;
  entry.append(title, body);
  list.append(entry);
}
function createRuleNotes(ids, suffix = "rule_notes") {
  const notes = createNoteList();
  for (const id of new Set(ids)) {
    const text = lib.translate[id + "_" + suffix];
    if (text) addNote(notes, get.translation(id), text);
  }
  if (notes.childElementCount) return notes;
}
function createGuozhanPlayerPanels(player, skillIds) {
  const canSeeHidden = player === game.me && !game.observe;
  const names = [player.name1, player.name2].filter((name, slot) => name && (canSeeHidden || !player.isUnseen(slot)));
  const tips = createNoteList();
  const commanders = createNoteList();
  const tipNames = new Set(names);
  for (const name of names) {
    const commander = get.guozhanCommanderInfo?.(name);
    if (!commander) continue;
    tipNames.add(commander.follower);
    const line = `${commander.unique ? "偏将（限一）" : "翼从"}：${commander.name} · 印牌【${commander.cardName}】${commander.ignoreDistance ? "（无距离限制）" : ""}`;
    const skills = (commander.skills || []).filter((id) => lib.translate[id + "_info"]).map((id) => `${get.translation(id)}：${get.plainText(lib.translate[id + "_info"])}`);
    addNote(commanders, get.translation(name), [line, ...skills].join("\n\n"));
  }
  for (const name of tipNames) {
    const text = lib.translate[name + "_combo_notes"];
    const follower = get.guozhanCommanderInfo?.(name)?.follower;
    if (text && follower && text === lib.translate[follower + "_combo_notes"]) continue;
    addNote(tips, get.translation(name), text || "暂无作者技巧");
  }
  if (!tips.childElementCount) addNote(tips, "武将技巧", "暂无可查看的武将技巧");
  for (const id of new Set(skillIds)) {
    const text = lib.translate[id + "_rule_notes"];
    if (text) addNote(tips, `${get.translation(id)} · 规则释疑`, text);
  }
  const panels = [["武将技巧", tips]];
  if (commanders.childElementCount) {
    addNote(commanders, "统领规则", lib.translate._gz_commander_info);
    panels.push(["统领信息", commanders]);
  }
  return panels;
}
function createCharacterReaderPanels(ids) {
  const commanders = createRuleNotes(ids, "commander_notes");
  const tipIds = /* @__PURE__ */ new Map();
  for (const id of ids) {
    const text = lib.translate[id + "_combo_notes"];
    if (text && !tipIds.has(text)) tipIds.set(text, id);
  }
  const tips = createRuleNotes(tipIds.values(), "combo_notes");
  return [...commanders ? [["统领信息", commanders]] : [], ...tips ? [["组合技巧", tips]] : []];
}
function configureSkillReader(dialog, notes, descriptionLabel = "技能说明", characterPanels = []) {
  dialog.classList.add("player-skill-reader");
  dialog.clickintro = true;
  const header = document.createElement("div");
  header.className = "skill-reader-header";
  const controls = document.createElement("div");
  controls.className = "skill-reader-controls";
  header.append(controls);
  dialog.prepend(header);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "skill-reader-close";
  close.textContent = "关闭";
  close.addEventListener("click", (event) => dialog._close?.(event));
  header.append(close);
  const makeButton = (label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    controls.append(button);
    return button;
  };
  if (!notes && !characterPanels.length) {
    controls.textContent = descriptionLabel;
    return;
  }
  const tabs = [{ button: makeButton(descriptionLabel), panel: dialog.contentContainer }];
  const details = notes ? [...characterPanels, ["规则释疑", notes]] : characterPanels;
  for (const [label, content] of details) {
    const panel = document.createElement("div");
    panel.className = "skill-reader-rules";
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", label);
    panel.append(content);
    dialog.append(panel);
    tabs.push({ button: makeButton(label), panel });
  }
  const select = (selected) => {
    for (const tab of tabs) {
      tab.panel.hidden = tab !== selected;
      tab.button.setAttribute("aria-pressed", String(tab === selected));
    }
  };
  for (const tab of tabs) tab.button.addEventListener("click", () => select(tab));
  select(tabs[0]);
}
export {
  configureSkillReader,
  createCharacterReaderPanels,
  createGuozhanPlayerPanels,
  createRuleNotes
};
