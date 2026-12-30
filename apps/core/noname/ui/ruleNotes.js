import { game, get, lib } from "noname";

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

export function createRuleNotes(ids, suffix = "rule_notes") {
	const notes = createNoteList();
	for (const id of new Set(ids)) {
		const text = lib.translate[id + "_" + suffix];
		if (text) addNote(notes, get.translation(id), text);
	}
	if (notes.childElementCount) return notes;
}

export function createGuozhanPlayerPanels(player, skillIds) {
	// Other seats and spectators may have internal IDs for hidden generals.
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
		const skills = (commander.skills || []).filter(id => lib.translate[id + "_info"]).map(id => `${get.translation(id)}：${get.plainText(lib.translate[id + "_info"])}`);
		addNote(commanders, get.translation(name), [line, ...skills].join("\n\n"));
	}
	for (const name of tipNames) {
		const text = lib.translate[name + "_combo_notes"];
		const follower = get.guozhanCommanderInfo?.(name)?.follower;
		const advice = lib.translate[name + "_play_notes"];
		const shared = text && follower && text === lib.translate[follower + "_combo_notes"];
		if (shared && !advice) continue;
		if (!advice && !text) addNote(tips, get.translation(name), "暂无作者技巧");
		else addCharacterNote(tips, name, advice, shared ? undefined : text);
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

export function createCharacterReaderPanels(ids) {
	const commanders = createRuleNotes(ids, "commander_notes");
	const tips = createNoteList();
	const seen = new Set();
	for (const id of ids) {
		const rating = get.guozhanRating?.(id);
		const text = lib.translate[id + "_combo_notes"];
		const note = seen.has(text) ? undefined : text;
		const advice = lib.translate[id + "_play_notes"];
		if (!rating && !note && !advice) continue;
		const heading = addCharacterNote(tips, id, advice, note);
		if (rating) addRating(heading, rating);
		if (note) seen.add(note);
	}
	return [...(commanders ? [["统领信息", commanders]] : []), ...(tips.childElementCount ? [["武将点评", tips]] : [])];
}

export function configureSkillReader(dialog, notes, descriptionLabel = "技能说明", characterPanels = []) {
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
	close.addEventListener("click", event => dialog._close?.(event));
	header.append(close);

	const makeButton = label => {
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
	const select = selected => {
		for (const tab of tabs) {
			tab.panel.hidden = tab !== selected;
			tab.button.setAttribute("aria-pressed", String(tab === selected));
		}
	};
	for (const tab of tabs) tab.button.addEventListener("click", () => select(tab));
	select(tabs[0]);
}
