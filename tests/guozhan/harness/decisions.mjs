import { game, lib, get, ui } from "noname";

function selectButtons(event, indices) {
	const dialog = typeof event.dialog === "number" ? get.idDialog(event.dialog) : event.dialog;
	if (!dialog?.buttons) throw Error("找不到选牌窗口 " + event.dialog);
	const buttons = indices.map(index => dialog.buttons[index]);
	const [min, max] = get.select(event.selectButton);
	if (buttons.length < min || (max >= 0 && buttons.length > max) || new Set(buttons).size !== buttons.length) {
		throw Error("选择数量错误");
	}
	const original = ui.selected.buttons.length;
	try {
		for (const button of buttons) {
			if (!button || !event.filterButton(button, event.player)) throw Error("非法选牌 " + indices);
			ui.selected.buttons.push(button);
		}
	} finally {
		ui.selected.buttons.length = original;
	}
	return { bool: true, buttons, links: buttons.map(button => button.link) };
}

function discardCards(event, indices) {
	const zone = event.player.getCards(event.position);
	const cards = indices.map(index => zone[index]);
	const [min, max] = get.select(event.selectCard);
	if (cards.length < min || (max >= 0 && cards.length > max) || new Set(cards).size !== cards.length ||
		cards.some(card => !card || !lib.filter.cardDiscardable(card, event.player, event) || !event.filterCard(card, event.player, event))) {
		throw Error("非法弃牌 " + indices);
	}
	return { bool: true, cards, rawcards: cards };
}

export function scriptDecision(event, player, queue, trace) {
	async function reply(current) {
		const request = {
			player,
			skill: current.getParent("trigger")?.skill || current.parent?.name,
			type: current.name,
		};
		const answer = queue.shift();
		trace.push({ request, answer });
		if (!answer || Object.entries(request).some(([k, v]) => v !== answer[k])) {
			throw Error("未匹配决策 " + JSON.stringify({ request, answer }));
		}
		const { result } = answer;
		if (current.name === "chooseTarget" && Array.isArray(result)) {
			const targets = result.map(seat => game.players[seat - 1]);
			const [min, max] = get.select(current.selectTarget);
			if (targets.length < min || (max >= 0 && targets.length > max) || new Set(targets).size !== targets.length ||
				targets.some(target => !target || !current.filterTarget(null, current.player, target))) {
				throw Error("非法目标座位 " + result);
			}
			current.result = { bool: true, targets };
		} else if (current.name === "chooseBool" && typeof result === "boolean") {
			current.result = { bool: result };
		} else if (current.name === "chooseButton") {
			current.result = selectButtons(current, result);
		} else if (current.name === "chooseToDiscard") {
			current.result = discardCards(current, result);
		} else if (current.name === "chooseToUse" && !current.forced && result === false) {
			current.result = { bool: false };
		} else {
			throw Error("未支持的决策 " + current.name);
		}
	}

	// 弃牌事件的后续步骤会实际调用 player.discard，不能用选择结果替代结算。
	if (event.name === "chooseToDiscard") {
		const steps = lib.element.content.chooseToDiscard;
		event.setContent([reply, ...steps.slice(1)]);
	} else {
		event.setContent(reply);
	}
}
