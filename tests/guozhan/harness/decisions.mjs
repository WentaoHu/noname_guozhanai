import { game, lib, get, ui } from "noname";

function selectButtons(event, indices) {
	let dialog = typeof event.dialog === "number" ? get.idDialog(event.dialog) : event.dialog;
	// 使用引擎的真实按钮构造逻辑，避免脚本答复掩盖弹窗格式错误。
	if (!dialog && Array.isArray(event.createDialog)) {
		dialog = ui.create.dialog(...event.createDialog, "hidden");
		dialog.close();
	}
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
	// 让引擎校验卡牌并结算使用，仅拦截内部的选择目标等决策。
	if (event.name === "chooseUseTarget") return;
	// 军令由引擎抽取并结算，发令人只选择实际提供的按钮。
	if (event.name === "chooseJunlingFor" && queue[0]?.type === "chooseButton") return;
	// 脚本仅指定双方手牌的序号，替换、亮牌、胜负和弃牌由拼点事件执行。
	if (event.name === "chooseToCompare" && queue[0]?.type === event.name) {
		const answer = queue.shift();
		const skill = event.getParent("trigger")?.skill || event.parent?.name;
		if (answer.player !== player || answer.skill !== skill || !Array.isArray(answer.result) || answer.result.length !== 2) throw Error("非法拼点决策");
		const fixed = {};
		for (const [i, side] of [event.player, event.target].entries()) {
			const card = side.getCards("h")[answer.result[i]];
			if (!card || !event.player.canCompare(event.target)) throw Error("无效拼点牌");
			fixed[side.playerid] = card;
		}
		event.fixedResult = fixed;
		trace.push({ request: { player, skill, type: event.name }, answer });
		return;
	}

	async function reply(current) {
		const request = {
			player,
			skill: current.getParent("trigger")?.skill || current.parent?.name,
			type: current.name,
		};
		const answer = queue.shift();
		// player.when 在运行时生成随机后缀。
		if (request.skill?.startsWith("player_when_") && answer?.skill === "player_when") request.skill = "player_when";
		trace.push({ request, answer });
		if (!answer || Object.entries(request).some(([k, v]) => v !== answer[k])) {
			throw Error("未匹配决策 " + JSON.stringify({ request, answer }));
		}
		if (answer.promptIncludes && !current.prompt?.includes(answer.promptIncludes)) {
			throw Error("提示应包含" + answer.promptIncludes + "，实际为" + current.prompt);
		}
		if (answer.forced != null && Boolean(current.forced) !== answer.forced) throw Error("决策是否强制与预期不符");
		const { result } = answer;
		if (result === "ai" && ["chooseCard", "chooseToDiscard", "chooseTarget"].includes(current.name)) {
			// 显式要求测试技能 AI 时，让引擎的下一步执行选牌与确认。
			current.result = "ai";
		} else if (["chooseTarget", "chooseCardTarget", "chooseButtonTarget", "choosePlayerCard", "chooseToDiscard"].includes(current.name) && result === false && !current.forced) {
			current.result = { bool: false };
		} else if (current.name === "chooseTarget" && Array.isArray(result)) {
			const targets = result.map(seat => game.players[seat - 1]);
			const [min, max] = get.select(current.selectTarget);
			if (targets.length < min || (max >= 0 && targets.length > max) || new Set(targets).size !== targets.length ||
				targets.some(target => !target || !current.filterTarget(current._get_card ?? null, current.player, target))) {
				throw Error("非法目标座位 " + result);
			}
			current.result = { bool: true, targets };
		} else if (current.name === "chooseControl" && Number.isInteger(result)) {
			const label = current.controls.length ? current.controls[result] : current.choiceList?.[result];
			if (!label) throw Error("无效选项 " + result);
			current.result = { bool: true, index: result, control: label };
		} else if (current.name === "chooseBool" && result === "ai") {
			// 仅显式指定时才调用当前技能绑定的 AI 决策。
			current.result = { bool: current.ai(current.getParent(), current.player) };
		} else if (current.name === "chooseBool" && typeof result === "boolean") {
			current.result = { bool: result };
		} else if (current.name === "chooseCardTarget") {
			const targets = (result.targets ?? [result.target]).map(seat => game.players[seat - 1]);
			const zone = current.player.getCards(current.position);
			const cards = result.cards.map(index => zone[index]);
			const [min, max] = get.select(current.selectCard);
			const [minTargets, maxTargets] = get.select(current.selectTarget);
			if (targets.length < minTargets || (maxTargets >= 0 && targets.length > maxTargets) || new Set(targets).size !== targets.length ||
				cards.length < min || (max >= 0 && cards.length > max) || new Set(cards).size !== cards.length ||
				cards.some(card => !card || !current.filterCard(card, current.player, current))) throw Error("非法选牌或目标");
			const original = ui.selected.targets.length;
			try {
				for (const target of targets) {
					if (!target || !current.filterTarget(cards[0], current.player, target)) throw Error("非法选牌目标");
					ui.selected.targets.push(target);
				}
				if (result.excluded?.some(seat => current.filterTarget(cards[0], current.player, game.players[seat - 1]))) {
					throw Error("范围外角色仍可选");
				}
			} finally {
				ui.selected.targets.length = original;
			}
			current.result = { bool: true, cards, targets };
		} else if (current.name === "chooseButtonTarget") {
			const picked = selectButtons(current, [result.button]);
			const target = game.players[result.target - 1];
			if (!target || !current.filterTarget(null, current.player, target)) throw Error("非法选牌目标");
			current.result = { ...picked, targets: [target] };
		} else if (current.name === "choosePlayerCard") {
			const zone = current.target.getCards(current.position);
			const card = zone[result];
			if (!card || !current.filterButton({ link: card }, current.player) || get.select(current.selectButton)[0] !== 1) throw Error("非法选牌位置 " + result);
			current.result = { bool: true, links: [card], cards: [card] };
		} else if (current.name === "chooseButton") {
			current.result = result === false && !current.forced ? { bool: false } : selectButtons(current, result);
		} else if (current.name === "chooseCard") {
			if (result === false && !current.forced) {
				current.result = { bool: false };
			} else {
				const card = current.player.getCards(current.position).find(item => item.name === result?.card && current.filterCard(item, current.player, current));
				const [min, max] = get.select(current.selectCard);
				if (!card || min > 1 || max === 0) throw Error("非法选牌 " + JSON.stringify(result));
				current.result = { bool: true, cards: [card] };
			}
		} else if (current.name === "chooseToGive") {
			const card = current.player.getCards(current.position).find(item => item.name === result?.card
				&& lib.filter.canBeGained(item, current.target, current.player) && current.filterCard(item, current.player, current));
			if (!card || get.select(current.selectCard).join() !== "1,1") throw Error("非法交牌 " + JSON.stringify(result));
			current.result = { bool: true, cards: [card], targets: [current.target] };
		} else if (current.name === "chooseToDiscard") {
			current.result = discardCards(current, result);
		} else if (current.name === "chooseToRespond" && result === false && !current.forced) {
			current.result = { bool: false };
		} else if (current.name === "chooseToUse") {
			// 脚本跳过了选牌界面，仍用界面同一套条件核对可用的技能入口。
			if (answer.skillOptions) {
				const owner = current.player;
				const skills = game.expandSkills(owner.getSkills("invisible").concat(lib.skill.global));
				for (const [skill, expected] of Object.entries(answer.skillOptions)) {
					const enabled = skills.includes(skill) && lib.filter.filterEnable(current, owner, skill);
					if (enabled !== expected) throw Error(skill + " 可用性期望 " + expected + "，实际 " + enabled);
				}
			}
			if (answer.aiTargets) {
				const { skill, card, rejected, allowed } = answer.aiTargets;
				const player = current.player;
				if (!player.hasSkill(skill) || !lib.filter.filterEnable(current, player, skill)) throw Error("不可用技能 " + skill);
				current.backup(skill);
				try {
					const material = player.getCards(current.position).find(item => item.name === card);
					if (!material || !current.filterCard(material, player, current)) throw Error("无效技能用牌 " + card);
					ui.selected.cards.push(material);
					for (const seat of [...rejected, ...allowed]) {
						const target = game.players[seat - 1];
						if (!current.filterTarget(get.card(), player, target)) throw Error("非法测试目标 " + seat);
						const score = current.ai2(target);
						if (rejected.includes(seat) ? !(score < 0) : !Number.isFinite(score)) throw Error("目标评分异常 " + seat + " " + score);
					}
				} finally {
					ui.selected.cards.length = 0;
					current.restore();
				}
			}
			if (result?.buttonSkill) {
				// 仅替代点击。让原 chooseToUse 创建备份技能、编译 precontent 并真正用牌。
				const { player } = current;
				const id = result.buttonSkill;
				if (!current.skill) {
					if (!lib.skill[id]?.chooseButton || !lib.filter.filterEnable(current, player, id)) throw Error("不可用的按钮技能 " + id);
					current.result = { bool: true, skill: id, cards: [], targets: [] };
				} else {
					if (current.skill !== id + "_backup") throw Error("技能备份不匹配");
					const card = get.autoViewAs(lib.skill[current.skill].viewAs, []);
					const target = game.players[result.target - 1];
					if (!current._backup.filterCard(card, player, current) || !current.filterTarget(card, player, target)) throw Error("非法转化目标");
					current.result = { bool: true, skill: current.skill, card, cards: [], targets: [target] };
				}
			} else if (result === false && !current.forced) {
				current.result = { bool: false };
			} else if (result?.skill && result.cards && current.type === "phase") {
				const { player } = current;
				const { skill } = result;
				const info = lib.skill[skill];
				const targets = (result.targets ?? [result.target]).map(seat => game.players[seat - 1]);
				const zone = player.getCards(info.position || "h");
				const cards = result.cards.map(index => typeof index === "string" ? zone.find(card => card.name === index) : zone[index]);
				const [min, max] = get.select(info.selectCard ?? (info.filterCard ? 1 : 0));
				const view = info.viewAs && typeof info.viewAs === "object" ? get.autoViewAs(info.viewAs, cards) : null;
				const [minTargets, maxTargets] = view ? lib.filter.selectTarget(view, player) : get.select(info.selectTarget ?? (info.filterTarget ? 1 : 0));
				const canTarget = target => view
					? player.canUse(view, target)
					: info.filterTarget === true || (typeof info.filterTarget === "function" && info.filterTarget(null, player, target));
				const available = game.expandSkills(player.getSkills("invisible").concat(lib.skill.global));
				if (!available.includes(skill) || !lib.filter.filterEnable(current, player, skill) || (info.viewAs && !view)
					|| cards.length < min || (max >= 0 && cards.length > max) || new Set(cards).size !== cards.length
					|| cards.some(card => !card || !get.filter(info.filterCard)(card, player, current))
					|| targets.length < minTargets || (maxTargets >= 0 && targets.length > maxTargets)
					|| new Set(targets).size !== targets.length || targets.some(target => !target || !canTarget(target))) throw Error("非法技能决策 " + skill);
				current.result = { bool: true, skill, cards, targets };
				if (view) current.result.card = view;
				await player.useResult(current.result, current);
			} else if (result?.card && !current.nouse && (current.type === "dying" || result.target)) {
				const { player } = current;
				const target = current.dying || game.players[result.target - 1];
				const info = result.skill && lib.skill[result.skill];
				const material = player.getCards(info?.position || "h").find(card => card.name === result.card);
				if (!material || (result.skill && (!player.hasSkill(result.skill) || !lib.filter.filterEnable(current, player, result.skill)
					|| !get.filter(info.filterCard)(material, player, current)))) throw Error("非法用牌 " + result.card);
				const card = get.autoViewAs(info?.viewAs || material, [material]);
				if (!target || !current.filterCard(card, player, current) || !current.filterTarget(card, player, target)) throw Error("非法用牌目标");
				// 南蛮等全体牌由正常选牌界面展开全部合法目标，脚本也走同一目标过滤器。
				const targets = get.info(card).selectTarget === -1
					? game.filterPlayer(t => current.filterTarget(card, player, t)) : [target];
				current.result = { bool: true, card, cards: [material], targets, skill: result.skill };
				await player.useResult(current.result, current);
			} else if (current.respondTo && !current.nouse && result?.card === "shan") {
				const card = current.player.getCards("h").find(item => item.name === "shan" && current.filterCard(item, current.player, current));
				if (!card) throw Error("无法使用闪");
				current.result = { bool: true, card: get.autoViewAs(card), cards: [card], targets: [] };
				current.result.result = await current.player.useResult(current.result, current).forResult();
			} else if (current.nouse && typeof result?.card === "string") {
				// 无懈等响应由父事件调用 useResult，脚本只选择合法的实体手牌。
				const card = current.player.getCards("h").find(item => item.name === result.card && current.filterCard(item, current.player, current));
				if (!card) throw Error("无法响应 " + result.card);
				current.result = { bool: true, card: get.autoViewAs(card), cards: [card], targets: [] };
			} else {
				throw Error("非法用牌决策 " + JSON.stringify(result));
			}
		} else {
			throw Error("未支持的决策 " + current.name);
		}
	}

	// 保留引擎的交牌步骤，以便断言接收方实际得到的手牌。
	if (event.name === "chooseToGive") {
		event.setContent([reply, ...lib.element.content.chooseToGive.slice(1)]);
		return;
	}

	// 弃牌事件的后续步骤会实际调用 player.discard，不能用选择结果替代结算。
	if ((event.name === "chooseToUse" && queue[0]?.result?.buttonSkill) || event.name === "chooseToDiscard" || (["chooseCard", "chooseTarget"].includes(event.name) && queue[0]?.result === "ai")) {
		const steps = lib.element.content[event.name];
		event.setContent([reply, ...steps.slice(1)]);
	} else {
		event.setContent(reply);
	}
}
