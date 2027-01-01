import { lib, ui } from "noname";

let current, bar, frame, expiry;
const obstacles = "#arena > :is(.player, .card, .dialog, .popup, #me, #roundmenu), #control > .control, #system .button, dialog[open]";

// All measurements are viewport pixels, independent of the game board's zoom.
// Keep the same slot during a response unless a moving card or prompt needs it.
function place() {
	const boxes = [];
	for (const node of document.querySelectorAll(obstacles)) {
		if (node.classList.contains("hidden") || (node.checkVisibility && !node.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) continue;
		const box = node.getBoundingClientRect();
		if (box.width && box.height) boxes.push(box);
	}
	const { left, right, height } = bar.getBoundingClientRect();
	const center = innerHeight * 0.34 - height / 2;
	const positions = [parseFloat(bar.style.getPropertyValue("--action-top")), center, ...boxes.flatMap(b => [b.top - height - 6, b.bottom + 6]).sort((a, b) => Math.abs(a - center) - Math.abs(b - center))];
	const top = positions.find(y => y >= innerHeight * 0.18 && y + height <= innerHeight * 0.78 &&
		boxes.every(b => b.right <= left || b.left >= right || b.bottom <= y - 3 || b.top >= y + height + 3));
	bar.style.visibility = top == null ? "hidden" : "visible";
	if (top != null) bar.style.setProperty("--action-top", top + "px");
	frame = requestAnimationFrame(place);
}

export function hideBar() {
	removeText();
	if (current) current.muted = true;
}

function removeText() {
	cancelAnimationFrame(frame);
	bar?.remove();
	bar = null;
}

function clear() {
	clearTimeout(expiry);
	removeText();
	current?.source?.classList.remove("gz-action-source");
	current?.target?.classList.remove("gz-action-hit", "gz-action-help");
}

// Packets contain public labels only. A result may update a line that expired
// during a long prompt, but never one dismissed locally or superseded.
export function receive({ id, title, detail, help }, source, target) {
	if (title) {
		if (current && id <= current.id) return;
		clear();
		current = { id, title, source, muted: lib.config.show_ai_action_bar === false };
	} else if (id !== current?.id) return;
	clearTimeout(expiry);
	current.target?.classList.remove("gz-action-hit", "gz-action-help");
	current.target = target;
	current.source?.classList.add("gz-action-source");
	target?.classList.add(help ? "gz-action-help" : "gz-action-hit");
	expiry = setTimeout(clear, 1100);
	if (current.muted || !ui.arena?.isConnected) return;
	if (!bar) {
		bar = document.createElement("aside");
		bar.id = "gz-action-bar";
		bar.setAttribute("role", "status");
		bar.append(document.createElement("strong"), document.createElement("span"));
		bar.firstChild.textContent = current.title;
		document.body.append(bar);
		frame = requestAnimationFrame(place);
	}
	bar.lastChild.textContent = detail;
}
