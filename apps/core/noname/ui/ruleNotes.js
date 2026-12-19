import { get, lib } from "noname";

export function createRuleNotes(ids) {
	const notes = document.createElement("div");
	notes.className = "rule-notes-list";
	for (const id of new Set(ids)) {
		const text = lib.translate[id + "_rule_notes"];
		if (!text) continue;
		const entry = document.createElement("section");
		const title = document.createElement("h3");
		const body = document.createElement("p");
		title.textContent = get.translation(id);
		body.textContent = text;
		entry.append(title, body);
		notes.append(entry);
	}
	if (notes.childElementCount) return notes;
}

export function configureSkillReader(dialog, notes, descriptionLabel = "技能说明") {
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

	if (!notes) {
		controls.textContent = descriptionLabel;
		return;
	}

	const description = makeButton(descriptionLabel);
	const rules = makeButton("规则释疑");
	const rulePanel = document.createElement("div");
	rulePanel.className = "skill-reader-rules";
	rulePanel.setAttribute("role", "region");
	rulePanel.setAttribute("aria-label", "规则释疑");
	rulePanel.append(notes);
	dialog.append(rulePanel);

	const selectRules = showRules => {
		dialog.contentContainer.hidden = showRules;
		rulePanel.hidden = !showRules;
		description.setAttribute("aria-pressed", String(!showRules));
		rules.setAttribute("aria-pressed", String(showRules));
	};
	description.addEventListener("click", () => selectRules(false));
	rules.addEventListener("click", () => selectRules(true));
	selectRules(false);
}
