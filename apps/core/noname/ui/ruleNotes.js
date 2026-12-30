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

export function createCommanderDetails(names) {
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

export function visibleGuozhanGenerals(player) {
	// Other seats and spectators may have internal IDs for hidden generals.
	const canSeeHidden = player === game.me && !game.observe;
	return [player.name1, player.name2].filter((name, slot) => name && (canSeeHidden || !player.isUnseen(slot)));
}

export function createGuozhanPlayerPanels(player, skillIds) {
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
		else addCharacterNote(tips, name, advice, shared ? undefined : text);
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

export function createCharacterReaderPanels(ids) {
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
	return tips.childElementCount ? [["武将点评", tips]] : [];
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
