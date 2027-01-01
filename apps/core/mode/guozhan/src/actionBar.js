import { lib, ui } from "noname";

let current, bar, frame, expiry;
const obstacles = "#arena > :is(.player, .card, .dialog, .popup, #me, #roundmenu), #control > .control, #system .button, dialog[open]";

// Reserve room for up to seven other seats without moving the heading as
// each result arrives. Shorter gaps show the newest complete rows.
const rowHeight = 18, maxRows = 7;
function placeGroup(boxes, left, right) {
	const gaps = [];
	let start = innerHeight * 0.18;
	const end = innerHeight * 0.80;
	for (const b of boxes.sort((a, b) => a.top - b.top)) {
		if (b.right <= left || b.left >= right || b.bottom <= start - 6 || b.top >= end + 6) continue;
		gaps.push([start, b.top - 6]);
		start = Math.max(start, b.bottom + 6);
	}
	gaps.push([start, end]);
	const header = bar.offsetHeight - bar.lastChild.offsetHeight;
	let best;
	for (const [from, to] of gaps) {
		const rows = Math.min(maxRows, Math.floor((to - from - header) / rowHeight));
		if (rows < 1) continue;
		// A card that started with one target can expand in its original slot.
		const anchor = current.anchor;
		if (anchor >= from && current.lines.size <= rows && anchor + header + current.lines.size * rowHeight <= to) {
			best = { top: anchor, rows: current.lines.size };
			break;
		}
		const height = header + rows * rowHeight;
		// Most thrown cards travel down from the upper seats to the centre.
		const preferred = innerHeight * 0.60;
		const top = Math.max(from, Math.min(preferred, to - height));
		const distance = Math.abs(top - preferred);
		if (!best || rows > best.rows || (rows === best.rows && distance < best.distance)) best = { top, rows, distance };
	}
	if (!best) return;
	const list = bar.lastChild;
	list.style.maxHeight = best.rows * rowHeight + "px";
	list.scrollTop = list.scrollHeight;
	return best.top;
}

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
	let top;
	if (current.grouped) top = placeGroup(boxes, left, right);
	else {
		const center = innerHeight * 0.34 - height / 2;
		const positions = [parseFloat(bar.style.getPropertyValue("--action-top")), center, ...boxes.flatMap(b => [b.top - height - 6, b.bottom + 6]).sort((a, b) => Math.abs(a - center) - Math.abs(b - center))];
		top = positions.find(y => y >= innerHeight * 0.18 && y + height <= innerHeight * 0.78 &&
			boxes.every(b => b.right <= left || b.left >= right || b.bottom <= y - 3 || b.top >= y + height + 3));
	}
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
	if (current) {
		current.lines = null;
		current.pending = null;
	}
}

function clear() {
	clearTimeout(expiry);
	removeText();
	current?.source?.classList.remove("gz-action-source");
	current?.target?.classList.remove("gz-action-hit", "gz-action-help");
}

function finishRow() {
	if (!current.pending) return;
	current.pending.lastChild.textContent = "已结算";
	current.pending = null;
}

function showRow(key, row, help) {
	if (!row.outcome) finishRow();
	let line = current.lines.get(key);
	if (!line) {
		line = document.createElement("span");
		line.append(document.createElement("span"), document.createElement("span"));
		if (!current.lines.size) bar.lastChild.replaceChildren();
		bar.lastChild.append(line);
		current.lines.set(key, line);
	}
	line.firstChild.textContent = row.name;
	line.lastChild.textContent = row.outcome || "结算中";
	line.dataset.tone = !row.outcome ? "pending" : help ? "help" : "hit";
	if (!row.outcome) current.pending = line;
	else if (current.pending === line) current.pending = null;
}

// Packets contain public labels only. A result may update a line that expired
// during a long prompt, but never one dismissed locally or superseded.
export function receive({ id, title, detail, help, grouped, row, previous, done }, source, target) {
	if (title) {
		if (current && id <= current.id) return;
		clear();
		current = { id, title, source, grouped, muted: lib.config.show_ai_action_bar === false };
	} else if (id !== current?.id) return;
	clearTimeout(expiry);
	if (done) {
		finishRow();
		expiry = setTimeout(clear, 1100);
		return;
	}
	current.target?.classList.remove("gz-action-hit", "gz-action-help");
	current.target = target;
	current.source?.classList.add("gz-action-source");
	target?.classList.add(help ? "gz-action-help" : "gz-action-hit");
	if (previous) current.grouped = true;
	// Hold the list across a human response. Settlement restarts normal expiry.
	expiry = setTimeout(clear, current.grouped ? 60000 : 1100);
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
	if (current.grouped && !current.lines) {
		if (previous) current.anchor = parseFloat(bar.style.getPropertyValue("--action-top"));
		bar.className = "grouped";
		bar.style.setProperty("--row-height", rowHeight + "px");
		current.lines = new Map();
		if (previous) showRow(previous.key, previous.row, previous.help);
	}
	if (current.grouped && row) showRow(target.playerid ?? target.getSeatNum(), row, help);
	else if (!current.lines?.size) bar.lastChild.textContent = detail;
}
