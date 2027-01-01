import { attitudeOf } from "./ai/queries.js";
import { game, get, lib, _status } from "noname";

export function replayGeneralSwap(player, { other, slots, generals }) {
	const target = game.playerMap[other];
	if (!target) return;
	setSlots([player, target], slots, generals);
}

// 只传槽位。选择暗将时不可把其真实姓名放入其他角色的对话框。
export function generalSlots(player) {
	return [0, 1].filter(slot => lib.character[player["name" + (slot + 1)]]);
}

export function canSwap(a, x, b, y) {
	if (a === b) return x !== y;
	// 跨角色交换时，接收士兵的一方必须在另一槽保有武将。
	const left = [a.name1, a.name2];
	const right = [b.name1, b.name2];
	const isGeneral = name => name && !name.startsWith("gz_shibing");
	return (isGeneral(left[1 - x]) || isGeneral(right[y])) && (isGeneral(right[1 - y]) || isGeneral(left[x]));
}

export async function chooseSlot(chooser, owner, prompt, fixed, slots = generalSlots(owner), preferred) {
	if (fixed != null) return slots.includes(fixed) ? fixed : null;
	if (slots.length < 2) return slots[0] ?? null;
	const labels = slots.map(slot => {
		const name = owner["name" + (slot + 1)];
		return (slot ? "副将" : "主将") + (owner !== chooser && owner.isUnseen(slot) ? "（暗置）" : "·" + get.translation(name));
	});
	const result = await chooser.chooseControl(labels).set("prompt", prompt + "：" + get.translation(owner))
		.set("slotPreference", slots.includes(preferred) ? slots.indexOf(preferred) : 1)
		.set("ai", () => get.event().slotPreference).forResult();
	return slots[result.index] ?? null;
}

// 先完成双方所有选择，再创建一次交换事件。固定槽位同样在结算时复核。
export async function offerSwap(chooser, a, b, reason, { first, second, forced = false, plan } = {}) {
	if (!a.isIn() || !b.isIn() || !generalSlots(a).length || !generalSlots(b).length) return false;
	if ((first != null && !generalSlots(a).includes(first)) || (second != null && !generalSlots(b).includes(second))) return false;
	if (!forced && !(await chooser.chooseBool(reason + "：是否交换武将？").set("swapPlan", plan === undefined ? null : !!plan).set("swapOwner", a).set("ai", () => get.event().swapPlan ?? get.guozhanAttitudeOf(get.player(), get.event().swapOwner) > 0).forResultBool())) return false;
	const options = generalSlots(b).filter(y => second == null || y === second);
	const available = generalSlots(a).filter(x => options.some(y => canSwap(a, x, b, y)));
	const x = await chooseSlot(chooser, a, reason, first, available, plan?.first);
	if (x == null) return false;
	const y = await chooseSlot(chooser, b, reason, second, options.filter(y => canSwap(a, x, b, y)), plan?.second);
	if (y == null) return false;
	const result = await swapGenerals(a, x, b, y).forResult();
	return !!result.bool;
}

export function swapGenerals(a, x, b, y) {
	const next = game.createEvent("swapGenerals");
	next.player = a;
	next.target = b;
	next.slots = [x, y];
	next.generals = [a["name" + (x + 1)], b["name" + (y + 1)]];
	next.setContent(resolveSwap);
	return next;
}

function valid(event) {
	return event.generals[0] !== event.generals[1] && [event.player, event.target].every((p, i) =>
		p.isIn() && generalSlots(p).includes(event.slots[i]) && p["name" + (event.slots[i] + 1)] === event.generals[i]) &&
		canSwap(event.player, event.slots[0], event.target, event.slots[1]);
}

// 联机端和主持端一起提交两个槽位，避免同一角色主副互换时按姓名查找错位。
function setSlots(players, slots, names) {
	for (let i = 0; i < 2; i++) {
		const p = players[i], slot = slots[i];
		p["name" + (slot + 1)] = names[1 - i];
		p.skin[slot ? "name2" : "name"] = names[1 - i];
	}
	for (const p of new Set(players)) {
		p.name = p.isUnseen(0) ? p.name2 : p.name1;
		p.sex = lib.character[p.name].sex;
		p.updateSoldierName();
		for (let i = 0; i < 2; i++) {
			if (players[i] === p) p.$reinit(names[i], names[1 - i], "nosmooth", true);
		}
		p.update();
	}
}

async function resolveSwap(event) {
	event.result = { bool: false };
	if (!valid(event)) return;
	const players = [event.player, event.target];
	const { slots, generals } = event;
	for (let i = 0; i < 2; i++) {
		if (players[i].isUnseen(slots[i])) await players[i].showCharacter(slots[i], true, true);
		if (!valid(event) || players[i].isUnseen(slots[i])) return;
	}
	const moved = generals.map((name, i) => {
		const owner = players[i];
		const skills = get.character(name, 3).filter(skill => lib.skill[skill]);
		const spent = skills.filter(skill => owner.awakenedSkills.includes(skill));
		const lost = owner.storage.gz_hanjin_jin_lost?.[name] || [];
		const petitions = name === "gz_xf_huangquan" && players[0] !== players[1] ? owner.getExpansions("gz_bc_jianshu").slice() : [];
		return { owner, skills, spent, lost, name, petitions };
	});
	// 国战原有的主副将技在此标志下跳过开局扣减体力上限。
	const previous = _status._isSwitchPos;
	try {
		_status._isSwitchPos = true;
		game.broadcastAll(setSlots, players, slots, generals);
		for (const { owner, skills, spent, name, lost } of moved) {
			if (lost.length) delete owner.storage.gz_hanjin_jin_lost[name];
			for (const skill of spent) owner.restoreSkill(skill);
			owner.removeSkill(skills.filter(skill => !lost.includes(skill)));
		}
		for (const [i, { skills, spent, name, lost }] of moved.entries()) {
			const recipient = players[1 - i];
			if (lost.length) {
				recipient.storage.gz_hanjin_jin_lost ??= {};
				recipient.storage.gz_hanjin_jin_lost[name] = lost;
			}
			recipient.addSkill(skills.filter(skill => !lost.includes(skill) && (!lib.skill[skill]?.zhuSkill || recipient.isZhu2())));
			for (const skill of spent) recipient.awakenSkill(skill);
			recipient.checkConflict();
		}
		if (moved.some(item => item.lost.length)) {
			for (const player of new Set(players)) player.syncStorage("gz_hanjin_jin_lost");
		}
	} finally {
		_status._isSwitchPos = previous;
	}
	// 只移动黄权的疏。同一角色主副互换或交换其他武将不移动扩展牌。
	for (const [i, { owner, petitions }] of moved.entries()) {
		if (petitions.length) await players[1 - i].addToExpansion(petitions, owner, "giveAuto").gaintag.add("gz_bc_jianshu");
	}
	game.log(event.player, "与", event.target, "交换了武将", ...generals.map(name => "#b" + get.translation(name)));
	game.addVideo("gzGeneralSwap", event.player, { other: event.target.dataset.position, slots, generals });
	event.result = { bool: true };
}
