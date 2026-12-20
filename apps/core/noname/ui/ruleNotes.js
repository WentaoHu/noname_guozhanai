import { get, lib } from "noname";

export function createRuleNotes(ids, suffix = "rule_notes") {
	const notes = document.createElement("div");
	notes.className = "rule-notes-list";
	for (const id of new Set(ids)) {
		const text = lib.translate[id + "_" + suffix];
		if (!text) continue;
		const entry = document.createElement("section");
		const title = document.createElement("h3");
		const body = document.createElement("p");
		title.textContent = get.translation(id);
		body.textContent = text;
		if (suffix === "combo_notes") body.style.whiteSpace = "pre-line";
		entry.append(title, body);
		notes.append(entry);
	}
	if (notes.childElementCount) return notes;
}

export function createCharacterReaderPanels(ids) {
	const commanders = createRuleNotes(ids, "commander_notes");
	const tipIds = new Map();
	for (const id of ids) {
		const text = lib.translate[id + "_combo_notes"];
		if (text && !tipIds.has(text)) tipIds.set(text, id);
	}
	const tips = createRuleNotes(tipIds.values(), "combo_notes");
	return [...(commanders ? [["统领兵种", commanders]] : []), ...(tips ? [["组合技巧", tips]] : [])];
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
	const details = notes ? [["规则释疑", notes], ...characterPanels] : characterPanels;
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
