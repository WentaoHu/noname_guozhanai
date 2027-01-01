import { game, get, lib, _status } from "noname";
import { receive, hideBar } from "./actionBar.js";
import { remainingDelay, nextStrike, pauseForAction } from "./pace.js";

const actions = new WeakMap();
const pending = new WeakMap();
let sequence = 0, strike, waiting;

function label(player) {
	const shown = !player.isUnseen(0) ? player.name1 : !player.isUnseen(1) ? player.name2 : null;
	return shown ? get.translation(shown) : player.node.name_seat?.textContent || player.getSeatNum() + "号位";
}

function send(packet, source, target) {
	game.broadcastAll((data, actor, recipient) => {
		game.guozhanPace?.()?.receive(data, actor, recipient);
	}, packet, source, target);
}

function parentAction(event) {
	return actions.get(event.getParent(e => actions.has(e), true));
}

function update(action, detail, target, help = action?.help, outcome) {
	if (action?.id !== sequence) return;
	action.updated = true;
	const packet = { id: action.id, detail, help };
	if (action.recipients && target && outcome !== undefined) {
		const row = { name: label(target), outcome };
		action.recipients.add(target);
		// A single-target card can reach more seats during settlement. Include
		// the first public result when expanding, even if its hint has expired.
		if (!action.grouped && action.recipients.size > 1) {
			action.grouped = true;
			packet.previous = action.first;
		}
		if (action.grouped) packet.row = row;
		else action.first = { key: target.playerid ?? target.getSeatNum(), row, help };
		if (action.recipients.size >= 4 && !_status.connectMode) action.kind = "group";
	}
	send(packet, action.source, target);
}

function begin(event) {
	if (game.online || _status.over) return;
	const { player, card, skill } = event;
	const parent = parentAction(event);
	const choice = event.getParent("chooseToUse", true);
	const rescue = choice?.type === "dying" && choice.player === player;
	const reveal = event.name === "showCharacter";
	if (reveal && parent) {
		update(parent, label(player) + "明置了" + event.toShow.map(id => get.translation(id)).join("、"), player, true);
		return;
	}
	if (parent && !rescue && (event.respondTo || ["shan", "wuxie"].includes(card?.name))) {
		respond(event);
		return;
	}
	const skillName = skill && lib.skill[skill]?.log !== false && !lib.skill[skill]?.direct && get.skillTranslation(skill, player);
	const targets = event.hideTargets || (!card && lib.skill[skill]?.log === "notarget") ? [] : event.targets || [];
	const target = targets.length === 1 ? targets[0] : null;
	const phase = event.getParent("phaseUse", true);
	const count = card?.name === "sha" ? nextStrike(strike, player, target, phase) : 1;
	strike = card?.name === "sha" && target ? { source: player, target, phase, count } : null;
	const help = rescue || ["tao", "wugu", "taoyuan", "wuzhong"].includes(card?.name) || skill === "gz_rende";
	const grouped = Boolean(card && targets.length > 1);
	// One display interval for the whole card. Online keeps its existing pace.
	let kind = count > 1 ? "repeat" : rescue || reveal || skillName ? "key" : "normal";
	if (grouped && targets.length >= 4 && !_status.connectMode) kind = "group";
	const action = { id: ++sequence, source: player, target, help, grouped, links: 0, start: performance.now(), kind };
	if (card && !event.hideTargets) action.recipients = new Set();
	actions.set(event, action);
	// A phase choice settles at the existing phaseUse boundary, after triggers.
	// A response never owns another delay. Rescue waits only after safety.
	const owner = phase && !parent && !reveal && choice?.type === "phase" ? phase : event;
	if ((!parent || rescue) && !player.isMine() && !player.isOnline()) pending.set(owner, action);
	const who = label(player);
	const to = target ? "对" + (target === player ? "自己" : label(target)) : targets.length ? "对" + targets.length + "人" : "";
	const cardName = card && (card.name === "sha" && card.nature ? get.translation(card.nature) : "") + get.translation(card.name);
	const verb = !card ? "发动" : targets.length > 1 ? "用" : "使用";
	const title = reveal ? who + "明置了" + event.toShow.map(id => get.translation(id)).join("、")
		: who + to + verb + "【" + (cardName || skillName) + "】" + (count > 1 ? " ×" + count : "");
	const detail = card && skillName ? "发动【" + skillName + "】" : rescue ? "救援" : reveal ? "武将明置" : "结算中";
	send({ id: action.id, title, detail, help, grouped }, player, target);
}

function respond(event) {
	const action = parentAction(event);
	if (!action || !event.card) return;
	const card = "【" + get.translation(event.card.name) + "】";
	update(action, label(event.player) + "响应" + card, event.player, true, "出" + card);
}

function aim(event, target) {
	if (target && event.targets.length > 1 && !event.hideTargets) {
		update(actions.get(event), "正在结算 · " + label(target), target, undefined, "");
	}
}

function result(event) {
	const action = parentAction(event);
	if (!action || event.unreal || event.num <= 0) return;
	const heal = event.name === "recover";
	const nature = heal ? "" : event.hasNature("fire") ? "火焰" : event.hasNature("thunder") ? "雷电" : "";
	const linked = !heal && !event.notLink();
	const outcome = heal ? "回复" + event.num + "点体力"
		: linked ? "连环 ×" + ++action.links + " · " + event.num + "点" + nature.slice(0, 1) + "伤"
		: "受到" + event.num + "点" + nature + "伤害";
	update(action, label(event.player) + outcome, event.player, heal, outcome);
}

function remove(event, player, slot) {
	const detail = label(player) + "移除了" + (slot ? "副将" : "主将");
	const action = parentAction(event);
	if (action) update(action, detail, player);
	else {
		strike = null;
		send({ id: ++sequence, title: detail, detail: "武将移除" }, player);
	}
}

function settle(event) {
	const action = pending.get(event);
	pending.delete(event);
	const phase = event.name === "phaseUse";
	const visible = actions.get(event);
	if (visible && !visible.updated && event.name !== "showCharacter") {
		update(visible, event.all_excluded || event.cancelled ? "已取消" : "结算完成", visible.target);
	}
	if (visible?.grouped && visible.id === sequence) send({ id: visible.id, done: true }, visible.source);
	if (!phase && !action) return;
	const settled = performance.now();
	const player = action?.source || event.player;
	function remaining() {
		if (game.online || _status.over || _status.imchoosing || _status.dying.length || player.isMine() || player.isOnline()) return 0;
		const now = performance.now();
		const kind = action?.id === sequence ? action.kind : null;
		return remainingDelay(lib.config.ai_play_delay, kind, now - (action?.start ?? settled), phase ? now - settled : null);
	}
	if (remaining() > 0) {
		waiting = pauseForAction(remaining);
		return _status.pauseManager.setDelay(waiting.promise).finally(() => { waiting = null; });
	}
}

export const pace = { begin, respond, aim, result, remove, settle, receive, hideBar, refreshDelay: () => waiting?.refresh() };
