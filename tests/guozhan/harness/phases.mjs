import { game, get, lib, ui, _status } from "noname";

// 单阶段用于隔离技能。需要回合开始、历史重置和回合结束时用 turn。
export async function execute({ type, player: seat, probeIndex, turn = seat, phases, roundStart = false, slots, plays, card, target, nature, allowed, extraRandom = false, amount = 1 }) {
	const actor = game.players[seat - 1];
	const current = game.players[turn - 1];
	if (!actor || !current) throw Error("无效座位");
	_status.currentPhase = current;
	if (type === "canshiLoop") {
		const { verify } = await import("../skills/canshiLoop.test.mjs");
		await verify(card);
	} else if (type === "lebuEndgame") {
		const { verifyEndgame } = await import("/tests/skills/lebuEndgameAI.test.mjs");
		await verifyEndgame(actor);
	} else if (type === "cycleProbe") {
		const { cycleProbe } = await import("../skills/ai10.test.mjs");
		await cycleProbe(actor);
	} else if (type === "plannerProbe") {
		const { probe } = await import("../rules/ai10.test.mjs");
		await probe(actor);
	} else if (type === "observeChuanxin") {
		const defender = game.players[target - 1];
		const view = get.guozhanView;
		let seen = 0;
		get.guozhanView = function (owner, viewer) {
			const event = get.event();
			if (event?.name === "chooseButton" && event.player === actor && owner === defender) {
				if (viewer !== actor) throw Error("穿心选牌借用了受伤者视图");
				seen++;
			}
			return view.call(this, owner, viewer);
		};
		try {
			await execute({ type: "useCard", player: seat, target, card });
		} finally {
			get.guozhanView = view;
		}
		if (!seen) throw Error("没有经过穿心候选估值");
	} else if (type === "commanderCheck") {
		if (lib.skill._gz_commander.hiddenCard(actor, "shan")) throw Error("已有士兵时不能印闪");
	} else if (type === "edictReveal") {
		const { verify } = await import("../rules/edictReveal.test.mjs");
		await verify(probeIndex);
	} else if (type === "revealProbe") {
		const { assertReveal } = await import("../rules/ai08.test.mjs");
		await assertReveal(card);
	} else if (type === "strategyMatrix") {
		const { assertMatrix } = await import("../rules/ai07-matrix.test.mjs");
		await assertMatrix(probeIndex);
	} else if (type === "edictResponse") {
		const { verify } = await import("../rules/play004.test.mjs");
		await verify(card);
	} else if (type === "responseProbe") {
		const { probe } = await import("../rules/ai09.test.mjs");
		await probe(card);
	} else if (type === "shownRush") {
		const defender = game.players[1];
		await defender.showHandcards();
		await actor.phaseUse();
	} else if (type === "skill02Candidates") {
		const { exercise } = await import("../skills/skill02Candidates.test.mjs");
		await exercise(card);
	} else if (type === "skill02Taoluan") {
		const { finishTaoluan } = await import("../skills/skill02Slots.test.mjs");
		await finishTaoluan();
	} else if (type === "xiaoniEndgame") {
		const { verifyEndgame } = await import("../skills/xiaoni.test.mjs");
		await verifyEndgame(actor);
	} else if (type === "tuningProbe") {
		const { probe } = await import("../rules/ai12.test.mjs");
		await probe(card);
	} else if (type === "dimengEmpty") {
		const [, first, second] = game.players;
		if (game.hasPlayer(p => p !== actor && get.attitude(actor, p) < 1)) throw Error("仍有非友方");
		ui.selected.targets.push(first);
		try {
			const score = lib.skill.gz_dimeng.ai.result.target(actor, second);
			if (!Number.isFinite(score) || score > 0) throw Error("缔盟空候选评分异常");
		} finally {
			ui.selected.targets.pop();
		}
		await actor.phaseUse();
	} else if (type === "strategyWindow") {
		const { verify } = await import("../rules/strategy-window.mjs");
		await verify(probeIndex);
	} else if (type === "balance") {
		const { verify } = await import("../rules/ai15.test.mjs");
		await verify(probeIndex);
	} else if (type === "supportDecision") {
		const { verify } = await import("../rules/support.test.mjs");
		await verify(probeIndex);
	} else if (type === "commanderDecision") {
		const { verify } = await import("../rules/ai19.test.mjs");
		await verify(probeIndex);
	} else if (type === "teamRescue") {
		const { verify } = await import("../rules/ai14b.test.mjs");
		await verify(probeIndex);
	} else if (type === "battlefield") {
		const { verify } = await import("../rules/ai14.test.mjs");
		await verify(probeIndex);
	} else if (type === "strategyProbe") {
		const { assertStrategy } = await import("../rules/ai07.test.mjs");
		await assertStrategy(card);
	} else if (type === "identityProbe") {
		const { assertIdentity } = await import("../rules/ai06.test.mjs");
		await assertIdentity(card);
	} else if (type === "valuation") {
		const { assertValuation } = await import("../rules/ai04.test.mjs");
		await assertValuation(card);
	} else if (type === "draftSelection") {
		const { assertDraftSelection } = await import("../rules/draft-selection.test.mjs");
		await assertDraftSelection();
	} else if (type === "sequence") {
		for (const action of plays) await execute({ player: seat, turn, ...action });
	} else if (lib.phaseName.includes(type)) {
		await actor[type]();
	} else if (type === "turn") {
		if (current !== actor || phases?.some(name => !lib.phaseName.includes(name))) throw Error("非法回合设置");
		const turnEvent = actor.phase();
		if (phases) turnEvent.phaseList = phases.slice();
		const oldRoundFilter = _status.isRoundFilter;
		if (roundStart) _status.isRoundFilter = () => true;
		try {
			await turnEvent;
		} finally {
			if (roundStart) _status.isRoundFilter = oldRoundFilter;
		}
	} else if (type === "ai02ChooseTarget") {
		const result = await actor.chooseTarget(true, (_card, player, candidate) => candidate !== player)
			.set("ai", candidate => {
				if (extraRandom) Math.random();
				return (candidate.getSeatNum() === 3 ? 4 : 2) + Math.random() / 10;
			}).forResult();
		if (!result.bool || result.targets[0] !== game.players[target - 1]) throw Error("AI-02 unexpected AI target");
		await actor.draw(1);
	} else if (type === "useCards") {
		for (const play of plays) {
			await execute({ type: "useCard", player: seat, turn, card: play.card, target: play.target });
		}
	} else if (type === "addToExpansion") {
		const material = actor.getCards("h").find(item => item.name === card);
		if (!material || !lib.skill[slots[0]]) throw Error("武将牌上的牌无效");
		const move = actor.addToExpansion(material, actor, "giveAuto");
		move.gaintag.add(slots[0]);
		await move;
	} else if (type === "jinFormationAI") {
		const { probe } = await import("/tests/skills/jinFormationAI.test.mjs");
		await probe(probeIndex);
	} else if (type === "jinArsenalAI") {
		const { probe } = await import("/tests/skills/jinArsenalAI.test.mjs");
		await probe(probeIndex);
	} else if (type === "jinYidu") {
		const { verify } = await import("/tests/skills/jinYidu.test.mjs");
		await verify(probeIndex);
	} else if (type === "jinDefianceAI") {
		const { probe } = await import("/tests/skills/jinDefianceAI.test.mjs");
		await probe(probeIndex);
	} else if (type === "jinStandardAI") {
		const { checkJinAI } = await import("/tests/skills/jinAI.test.mjs");
		await checkJinAI();
	} else if (type === "ai03Context") {
		const { checkAI03 } = await import("/tests/skills/ai03Context.test.mjs");
		await checkAI03();
	} else if (type === "getUseValue") {
		const handCard = actor.getCards("h").find(item => item.name === card);
		if (!handCard || !actor.hasUseTarget(handCard)) throw Error("缺少可用手牌 " + card);
		// 同名牌重新进入评分会堵住浏览器事件循环，测试中在第二次进入时立即报错。
		const result = lib.card[card].ai.result;
		const score = result.player;
		let evaluating = false;
		result.player = function (...args) {
			if (evaluating) throw Error(card + " 递归计算自身收益");
			evaluating = true;
			try {
				return score.apply(this, args);
			} finally {
				evaluating = false;
			}
		};
		try {
			if (!Number.isFinite(actor.getUseValue(handCard))) throw Error("用牌收益异常 " + card);
		} finally {
			result.player = score;
		}
	} else if (type === "useCard") {
		const recipient = game.players[target - 1];
		const handCard = actor.getCards("h").find(item => item.name === card);
		if (!recipient || !handCard || !actor.canUse(handCard, recipient)) throw Error("无法对座位 " + target + " 使用 " + card);
		await actor.useCard(handCard, recipient);
	} else if (type === "yuanjiao") {
		const recipient = game.players[target - 1];
		const material = actor.getCards("h").find(item => item.name === card);
		const skill = card === "sha" ? "gz_bc_guixin_use" : "gz_bc_xuming";
		const info = lib.skill[skill];
		const virtual = { name: "yuanjiao", isCard: true };
		if (!material || !actor.canUse(virtual, recipient) || (skill === "gz_bc_guixin_use"
			? !info.filterTarget(virtual, actor, recipient)
			: !actor.hasSkill(skill) || !info.filterCard(material))) throw Error("非法远交转化");
		await actor.useCard(virtual, [material], [recipient]).set("skill", skill);
	} else if (type === "compare") {
		await actor.chooseToCompare(game.players[target - 1]);
	} else if (type === "awakenSkill") {
		if (!actor.hasSkill(slots[0]) || !lib.skill[slots[0]]?.limited) throw Error("不是可用的限定技");
		actor.awakenSkill(slots[0]);
	} else if (type === "showCards") {
		const cards = actor.getCards("h", card);
		if (!cards.length) throw Error("缺少要展示的手牌 " + card);
		await actor.showCards(cards);
	} else if (type === "skill02Counts") {
		const { exerciseCounts } = await import("../skills/skill02Counts.test.mjs");
		await exerciseCounts(card);
	} else if (type === "showCharacter") {
		// 强制即时结算，否则明置会延迟到测试快照之后。
		await actor.showCharacter(2, true, true);
	} else if (type === "gainFrom" || type === "discardFrom") {
		const owner = game.players[target - 1];
		const chosen = owner.getCards("he").find(item => item.name === card);
		if (!chosen) throw Error("缺少预设移动的牌 " + card);
		if (type === "gainFrom") await actor.gain(chosen, owner, "giveAuto");
		else await owner.discard(chosen).set("discarder", actor);
	} else if (type === "equipFromHand" || type === "addJudgeFromHand") {
		const owner = game.players[target - 1];
		const material = owner.getCards("h").find(item => item.name === card);
		if (!material) throw Error("缺少预设移动的手牌 " + card);
		if (type === "equipFromHand") await actor.equip(material);
		else await actor.addJudge(material);
	} else if (type === "checkCardPermission") {
		const sample = actor.getCards("h").find(c => c.name === card);
		if (!sample) throw Error("缺少要检查的手牌 " + card);
		for (const mod of ["cardEnabled", "cardRespondable"]) {
			const enabled = game.checkMod(sample, actor, "unchanged", mod, actor) !== false;
			if (enabled !== allowed) throw Error(card + " 的 " + mod + " 与预期不同");
		}
	} else if (type === "discardBatch") {
		const lose_list = plays.map(({ player, card }) => {
			const owner = game.players[player - 1];
			const material = owner.getCards("he").find(c => c.name === card);
			if (!material || !lib.filter.canBeDiscarded(material, actor, owner)) throw Error("非法批量弃牌 " + card);
			return [owner, [material]];
		});
		await game.loseAsync({ lose_list, discarder: actor }).setContent("discardMultiple");
	} else if (type === "respond") {
		const material = actor.getCards("h").find(c => c.name === card);
		if (!material) throw Error("缺少打出牌 " + card);
		await actor.respond(material);
	} else if (type === "discardEquip") {
		await actor.discard(actor.getCards("e"));
	} else if (type === "recover") {
		await actor.recover(amount);
	} else if (type === "mayChangeVice") {
		if (get.guozhanBaseScore(actor.name2) !== amount) throw Error("副将基础分不符 " + actor.name2);
		await actor.mayChangeVice(true);
	} else if (type === "removeCharacter") {
		await actor.removeCharacter(slots[0]);
	} else if (type === "transCharacter") {
		await actor.transCharacter(game.players[target - 1], slots[0] + 1, slots[1] + 1);
	} else if (type === "swapGenerals" || type === "rejectSwap") {
		const { swapGenerals } = await import("/mode/guozhan/src/generalSwap.js");
		const [first, second] = slots;
		const result = await swapGenerals(actor, first, game.players[target - 1], second).forResult();
		if (result.bool !== (type === "swapGenerals")) throw Error("交换武将结果与预期不符");
	} else if (type === "inRange") {
		const recipient = game.players[target - 1];
		if (actor.inRange(recipient) !== Boolean(amount)) throw Error("攻击范围异常 " + seat + " → " + target);
	} else if (type === "distance") {
		const recipient = game.players[target - 1];
		if (get.distance(actor, recipient) !== amount) throw Error("距离异常 " + get.distance(actor, recipient));
	} else if (type === "phaseEnd") {
		await _status.event.trigger("phaseEnd");
	} else if (type === "die") {
		await actor.die();
	} else if (type === "loseHp") {
		await actor.loseHp(amount);
	} else if (type === "damage") {
		const recipient = game.players[target - 1];
		if (nature) await recipient.damage(actor, amount, nature);
		else await recipient.damage(actor, amount);
	} else if (type === "draw") {
		await actor.draw(amount);
	} else if (type === "link") {
		await actor.link(true);
	} else if (type === "unlink") {
		await actor.link(false);
	} else if (type === "turnOver") {
		await actor.turnOver();
	} else {
		throw Error("未知操作 " + type);
	}
}
