import "../../noname.js";
import { get } from "../get/index.js";
import { lib } from "../library/index.js";
import { game } from "../game/index.js";
import { ui } from "./index.js";
import { _status } from "../status/index.js";
function createNoteList() {
  const list = document.createElement("div");
  list.className = "rule-notes-list";
  return list;
}
function addNote(list, titleText, bodyText) {
  const entry = document.createElement("section");
  const title = document.createElement("h3");
  title.textContent = titleText;
  entry.append(title);
  if (bodyText) {
    const body = document.createElement("p");
    body.textContent = bodyText;
    entry.append(body);
  }
  list.append(entry);
  return title;
}
function addCharacterNote(list, name, advice, original) {
  const heading = addNote(list, get.translation(name), advice || original);
  if (advice && original) {
    const details = document.createElement("details");
    details.className = "author-tips";
    const summary = document.createElement("summary");
    summary.textContent = "原作者点评";
    const body = document.createElement("p");
    body.textContent = original;
    details.append(summary, body);
    heading.parentElement.append(details);
  }
  return heading;
}
function createRuleNotes(ids, suffix = "rule_notes") {
  const notes = createNoteList();
  for (const id of new Set(ids)) {
    const text = lib.translate[id + "_" + suffix];
    if (text) addNote(notes, get.translation(id), text);
  }
  if (notes.childElementCount) return notes;
}
function createCommanderDetails(names) {
  const list = createNoteList();
  list.classList.add("commander-details");
  for (const name of names) {
    const commander = get.guozhanCommanderInfo?.(name);
    if (!commander) continue;
    const entry = document.createElement("section");
    const header = document.createElement("header");
    const portrait = document.createElement("img");
    portrait.alt = "";
    const image = get.character(commander.follower)?.img;
    if (image) portrait.src = lib.assetURL + image;
    const heading = document.createElement("h3");
    const role = commander.unique ? "偏将（限一）" : "翼从";
    heading.textContent = `${get.translation(name)}统领 · ${role} · ${commander.name}`;
    const card = document.createElement("span");
    card.textContent = `印牌【${commander.cardName}】${commander.ignoreDistance ? "（无距离限制）" : ""}`;
    if (image) header.append(portrait);
    header.append(heading, card);
    entry.append(header);
    for (const skill of commander.skills || []) {
      const text = get.skillInfoTranslation(skill);
      if (!text) continue;
      const line = document.createElement("p");
      const title = document.createElement("b");
      title.textContent = `【${get.translation(skill)}】`;
      line.append(title, text);
      entry.append(line);
    }
    list.append(entry);
  }
  if (!list.childElementCount) return;
  const rules = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "统领规则";
  const body = document.createElement("p");
  body.textContent = "统领明置后，同势力有士兵的角色可以将士兵升级为翼从。" + lib.translate._gz_commander_info;
  rules.append(summary, body);
  list.append(rules);
  return list;
}
function visibleGuozhanSlots(player) {
  const canSeeHidden = player === game.me && !game.observe;
  return [player.name1, player.name2].flatMap(
    (name, slot) => name && (canSeeHidden || !player.isUnseen(slot)) ? [{ name, slot }] : []
  );
}
function visibleGuozhanGenerals(player) {
  return visibleGuozhanSlots(player).map(({ name }) => name);
}
function createGuozhanSkillLayout(player, rows) {
  const panel = document.createElement("section");
  panel.className = "guozhan-skill-layout";
  const selector = document.createElement("nav");
  selector.className = "guozhan-skill-selector";
  selector.setAttribute("aria-label", "选择武将");
  const groups = document.createElement("div");
  groups.className = "guozhan-skill-groups";
  const generals = visibleGuozhanSlots(player);
  const sections = generals.map(({ name, slot }) => {
    const label = get.translation(name);
    const role = slot === 0 ? "主将" : "副将";
    const section = document.createElement("section");
    section.className = "guozhan-skill-group";
    section.setAttribute("aria-label", role + " · " + label);
    const portrait = ui.create.div(".guozhan-skill-portrait");
    portrait.setBackground(name, "character");
    const heading = document.createElement("h3");
    heading.textContent = label;
    const badge = document.createElement("small");
    badge.textContent = role;
    heading.append(" ", badge);
    const score = get.guozhanBaseScore?.(name);
    if (score != null) {
      const rating = document.createElement("small");
      rating.className = "guozhan-skill-score";
      rating.textContent = `综合评分 ${score}/100`;
      heading.append(" ", rating);
    }
    const list = ui.create.div(".guozhan-skill-list");
    list.append(heading);
    section.append(portrait, list);
    groups.append(section);
    const button = document.createElement("button");
    button.type = "button";
    const thumbnail = document.createElement("span");
    thumbnail.className = "guozhan-skill-thumb";
    thumbnail.style.backgroundImage = portrait.style.backgroundImage;
    button.append(thumbnail, label);
    selector.append(button);
    return { section, list, button, skills: game.expandSkills((get.character(name, 3) ?? []).slice()) };
  });
  const extras = document.createElement("section");
  extras.className = "guozhan-skill-extras";
  const other = { list: void 0 };
  const shared = { list: void 0 };
  for (const { id, description, appendix } of rows) {
    const owners = sections.filter(({ skills }) => skills.includes(id));
    const target = owners.length === 1 ? owners[0] : owners.length ? shared : other;
    if (!target.list) {
      target.list = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = target === shared ? "共有技能" : "其他技能";
      target.list.append(heading);
      extras.append(target.list);
    }
    const entry = ui.create.div(".player-skill-entry");
    target.list.append(entry);
    entry.append(description);
    if (appendix) entry.append(appendix);
  }
  for (const { list } of sections) {
    if (list.childElementCount === 1) {
      const empty = document.createElement("p");
      const chapter = _status.academy?.chapter;
      empty.textContent = chapter && chapter < 10 ? `教学${chapter}无可用技能` : "暂无可查看的技能";
      list.append(empty);
    }
  }
  function select(index) {
    sections.forEach(({ section, button }, i) => {
      section.classList.toggle("guozhan-skill-current", i === index);
      button.setAttribute("aria-pressed", String(i === index));
    });
    panel.scrollTop = 0;
  }
  if (sections.length > 1) {
    sections.forEach(({ button }, index) => button.addEventListener("click", () => select(index)));
    panel.append(selector);
  }
  select(0);
  if (sections.length) panel.append(groups);
  if (extras.childElementCount) panel.append(extras);
  if (!panel.childElementCount) {
    const empty = document.createElement("p");
    empty.className = "guozhan-skill-empty";
    empty.textContent = "暂无可查看的武将技能";
    panel.append(empty);
  }
  const commanders = createCommanderDetails(generals.map(({ name }) => name));
  if (commanders) panel.append(commanders);
  return panel;
}
function createGuozhanPlayerPanels(player, skillIds) {
  const names = visibleGuozhanGenerals(player);
  const tips = createNoteList();
  const tipNames = new Set(names);
  for (const name of names) {
    const commander = get.guozhanCommanderInfo?.(name);
    if (commander) tipNames.add(commander.follower);
  }
  for (const name of tipNames) {
    const text = lib.translate[name + "_combo_notes"];
    const follower = get.guozhanCommanderInfo?.(name)?.follower;
    const advice = lib.translate[name + "_play_notes"];
    const shared = text && follower && text === lib.translate[follower + "_combo_notes"];
    if (shared && !advice) continue;
    if (!advice && !text) addNote(tips, get.translation(name), "暂无作者技巧");
    else addCharacterNote(tips, name, advice, shared ? void 0 : text);
  }
  if (!tips.childElementCount) addNote(tips, "武将技巧", "暂无可查看的武将技巧");
  for (const id of new Set(skillIds)) {
    const text = lib.translate[id + "_rule_notes"];
    if (text) addNote(tips, `${get.translation(id)} · 规则释疑`, text);
  }
  return [["武将技巧", tips]];
}
function addRating(heading, rating) {
  const score = document.createElement("strong");
  const hint = document.createElement("small");
  score.textContent = rating.baseScore;
  hint.textContent = "各项满分 10 分";
  const info = document.createElement("details");
  info.className = "rating-info";
  const summary = document.createElement("summary");
  const icon = document.createElement("span");
  icon.textContent = "ⓘ";
  icon.setAttribute("aria-label", "评分说明");
  heading.append(" · 单将基础分 ", score, " / 100 ", icon, hint);
  const explanation = document.createElement("p");
  explanation.textContent = rating.explanation;
  heading.replaceWith(info);
  summary.append(heading);
  info.append(summary, explanation);
  const dimensions = document.createElement("div");
  dimensions.className = "skill-reader-dimensions";
  for (const { label, value } of rating.dimensions) {
    const row = document.createElement("span");
    const meter = document.createElement("meter");
    meter.max = 10;
    meter.value = value;
    meter.setAttribute("aria-label", label);
    row.append(label, meter, String(value));
    dimensions.append(row);
  }
  info.after(dimensions);
}
function createCharacterReaderPanels(ids) {
  const tips = createNoteList();
  const seen = /* @__PURE__ */ new Set();
  for (const id of ids) {
    const rating = get.guozhanRating?.(id);
    const text = lib.translate[id + "_combo_notes"];
    const note = seen.has(text) ? void 0 : text;
    const advice = lib.translate[id + "_play_notes"];
    if (!rating && !note && !advice) continue;
    const heading = addCharacterNote(tips, id, advice, note);
    if (rating) addRating(heading, rating);
    if (note) seen.add(note);
  }
  return tips.childElementCount ? [["武将点评", tips]] : [];
}
function configureSkillReader(dialog, notes, descriptionLabel = "技能说明", characterPanels = [], description = dialog.contentContainer) {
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
  if (description !== dialog.contentContainer) {
    description.classList.add("skill-reader-rules");
    dialog.append(description);
  }
  const tabs = [{ label: descriptionLabel, button: makeButton(descriptionLabel), panel: description }];
  const details = notes ? [...characterPanels, ["规则释疑", notes]] : characterPanels;
  for (const [label, content] of details) {
    const panel = content === dialog.contentContainer ? content : document.createElement("div");
    if (panel !== content) {
      panel.className = "skill-reader-rules";
      panel.append(content);
      dialog.append(panel);
    }
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", label);
    tabs.push({ label, button: makeButton(label), panel });
  }
  const animateTabs = description.classList.contains("guozhan-skill-layout");
  let current;
  const select = (selected) => {
    if (selected === current) return;
    if (animateTabs && current) {
      const index = tabs.indexOf(selected);
      controls.style.setProperty("--skill-reader-tab", index);
      dialog.dataset.skillReaderDirection = index > tabs.indexOf(current) ? "next" : "previous";
    }
    current = selected;
    for (const tab of tabs) {
      tab.panel.hidden = tab !== selected;
      tab.button.setAttribute("aria-pressed", String(tab === selected));
    }
  };
  for (const tab of tabs) tab.button.addEventListener("click", () => select(tab));
  dialog.selectSkillReaderTab = (label) => {
    const tab = tabs.find((tab2) => tab2.label === label);
    if (tab) select(tab);
  };
  select(tabs[0]);
}
export {
  configureSkillReader,
  createCharacterReaderPanels,
  createCommanderDetails,
  createGuozhanPlayerPanels,
  createGuozhanSkillLayout,
  createRuleNotes,
  visibleGuozhanGenerals
};
