import { lib, game, ui, get, _status } from "noname";
import { chapters, handbook, saveLesson, lessonSeats } from "../../../noname/init/onload/academy.js";

function leave(request) {
	const panel = document.querySelector("#gz-academy section");
	if (panel) {
		panel.hidden = false;
		panel.textContent = request.includes("/") ? "正在准备牌桌…" : "正在返回学堂…";
	}
	sessionStorage.setItem("guozhan-academy", request);
	game.returnToSplash();
}

function button(label, action) {
	const node = document.createElement("button");
	node.textContent = label;
	node.onclick = action;
	return node;
}

function choosePair(lesson) {
	const missing = lesson.pairs[0].find(id => !ui.selected.buttons.some(button => button.link === id));
	if (!missing) return ui.window.querySelector(".guozhan-selection-actions .primary:enabled");
	return ui.dialog?.buttons?.find(button => button.link === missing);
}

function guide(lesson) {
	const { chapter } = lesson;
	const info = chapters[chapter - 1];
	lib.init.css(lib.assetURL + "mode/guozhan/src", "academy");
	const root = document.createElement("aside");
	root.id = "gz-academy";
	const bar = document.createElement("header");
	const title = document.createElement("strong");
	const box = document.createElement("section");
	const portrait = document.createElement("img");
	portrait.src = lib.assetURL + "image/guozhan/character/gz_zhugeliang.jpg";
	portrait.alt = "诸葛亮";
	const text = document.createElement("span");
	text.setAttribute("aria-live", "polite");
	const actions = document.createElement("footer");
	const book = document.createElement("dialog");
	book.append(button("返回牌桌", () => book.close()));
	for (const [name, body] of handbook) {
		const heading = document.createElement("b");
		const p = document.createElement("p");
		heading.textContent = name;
		p.textContent = body;
		book.append(heading, p);
	}
	const replay = () => leave(chapter + "/" + lesson.step);
	let hint = "",
		level = 0,
		focus = null;
	const ask = button("提示", () => {
		level++;
		text.textContent = level === 1 ? hint : (focus?.() ? "看金框标出的位置。" : "") + hint;
		box.hidden = false;
	});
	bar.append(
		button("‹ 目录", () => leave(String(chapter))),
		title,
		ask,
		button("手册", () => book.showModal()),
		button("重练", replay),
		button("收放", () => (box.hidden = !box.hidden))
	);
	box.append(portrait, text, actions);
	root.append(bar, box, book);
	for (const type of ["click", "touchstart", "touchend", "touchmove", "wheel"]) root.addEventListener(type, e => e.stopPropagation());
	document.body.append(root);
	// Observe selection changes without changing any game input handler.
	let lit;
	// Shift the guide away from players and dialogs after layout changes.
	function placeGuide() {
		if (!ui.arena || box.hidden || root.classList.contains("lesson-result")) return;
		const { width, height } = root.getBoundingClientRect();
		const w = box.offsetWidth,
			h = box.offsetHeight;
		const mid = (width - w) / 2;
		const y = Math.max(bar.offsetHeight + 10, (height - h) * 0.42);
		const positions = [
			[12, height * 0.16],
			[width - w - 12, height * 0.16],
			[mid, y],
			[mid, bar.offsetHeight + 10],
		];
		const obstacles = [...game.players, ui.dialog, ui.control, ui.handcards1].filter(node => node?.offsetWidth).map(node => node.getBoundingClientRect());
		function overlap([left, top]) {
			return obstacles.reduce((sum, rect) => sum + Math.max(0, Math.min(left + w, rect.right) - Math.max(left, rect.left)) * Math.max(0, Math.min(top + h, rect.bottom) - Math.max(top, rect.top)), 0);
		}
		const [x, top] = positions.sort((a, b) => overlap(a) - overlap(b))[0];
		const left = x + "px";
		const yOffset = Math.max(top, bar.offsetHeight + 10) + "px";
		if (box.style.left !== left) box.style.left = left;
		if (box.style.top !== yOffset) box.style.top = yOffset;
	}
	function nextAction() {
		if (book.open) return book.firstElementChild;
		const close = ui.window?.querySelector(".skill-reader-close");
		if (close) return close;
		if (_status.paused2) return _status.pausing ? null : ui.window?.querySelector(".lesson-return");
		if (actions.firstElementChild) return box.hidden ? bar.lastElementChild : actions.firstElementChild;
		if (!focus && chapter === 10) return null;
		const target = focus?.();
		if (target?.isConnected) return target;
		const choice = ui.dialog?.buttons?.find(button => button.classList.contains("selectable") && !ui.selected.buttons.includes(button));
		if (choice) return choice;
		if (ui.confirm?.str?.includes("o") && ui.confirm.offsetWidth) return ui.confirm.firstElementChild;
	}
	const timer = setInterval(() => {
		placeGuide();
		const next = nextAction();
		if (lit === next) return;
		lit?.classList.remove("lesson-focus");
		lit = next || null;
		lit?.classList.add("lesson-focus");
	}, 160);
	function say(message, help = message, target) {
		title.textContent = info.title + "　" + (lesson.step + 1) + "/" + info.steps.length;
		text.textContent = message;
		hint = help;
		level = 0;
		focus = target;
		box.hidden = false;
		actions.replaceChildren();
	}
	function explain(message, label = "继续") {
		say(message);
		return new Promise(resolve =>
			actions.append(
				button(label, () => {
					actions.replaceChildren();
					resolve();
				})
			)
		);
	}
	function finish(ok, message) {
		clearInterval(timer);
		lit?.classList.remove("lesson-focus");
		say(message);
		ask.hidden = true;
		box.removeAttribute("style");
		root.classList.add("lesson-result");
		if (ok) saveLesson(chapter, 0, true);
		actions.append(button(ok ? "再练一次" : "重试本节", ok ? () => leave(chapter + "/0") : replay));
		if (ok && chapter < 10) actions.append(button("下一章 ›", () => leave(chapter + 1 + "/0")));
		if (ok && chapter === 10)
			actions.append(
				button("和家人联机", () => leave("0")),
				button("回首页", () => game.returnToSplash())
			);
		const primary = ok ? actions.children[1] : actions.firstElementChild;
		primary.classList.add("lesson-focus");
	}
	return { say, explain, finish, collapse: () => (box.hidden = true) };
}

export function prepareLesson(lesson) {
	const { chapter, step } = lesson;
	lesson.select = chapter === 10 || (chapter === 7 && step === 0);
	lesson.pairs = lessonSeats(chapter, step);
	_status.guozhanActiveFactions = ["wei", "shu", "wu", "qun"];
	// Only this local page uses these preferences. Returning to the splash reloads the app.
	lib.config.auto_confirm = false;
	lib.config.mode_config.guozhan = { ...lib.config.mode_config.guozhan, player_number: String(lesson.pairs.length), guozhan_mode: "normal", change_card: "disabled", separatism: false };
	saveLesson(chapter, step);
	lesson.guide = guide(lesson);
	if (lesson.select) lesson.guide.say("先选蜀国的关羽、张飞，再确认。先点的是主将，后点的是副将。", "两人同势力才能搭配。郭嘉是魏将，本次不能选。", () => choosePair(lesson));
	if (chapter === 10) {
		lib.onover.push(() => lesson.guide.finish(true, "初出茅庐！你完成了一场国战。下次遇到陌生武将，先看技能说明，再和家人商量。"));
	}
}

export async function runLesson(lesson) {
	const { chapter, step, guide } = lesson;
	const { say, explain, finish } = guide;
	const me = game.me;
	const [, enemy, far, ally] = game.players;
	const card = (name, suit = ["tao", "shan", "wuzhong", "lebu"].includes(name) ? "heart" : "spade") => game.createCard(name, suit, 7);
	const deal = (...names) => me.directgain(names.map(name => (typeof name === "string" ? card(name) : name)));
	const hp = (who, value) => {
		who.hp = value;
		who.update();
	};
	const focusCard = name => () => me.getCards("h", name).find(card => card.classList.contains("selectable") && !ui.selected.cards.includes(card));
	const aim = target => (ui.selected.targets.includes(target) ? null : target);
	const playSha = () => (ui.selected.cards.length ? aim(enemy) : focusCard("sha")());
	const skill = id => Array.from(ui.control.querySelectorAll(".control > div")).find(node => node.link?.startsWith?.(id) && node.offsetWidth);
	function markReturn(layer) {
		if (!layer || ui.window.querySelector(".skill-reader-close")) return;
		// The existing backdrop handler closes the popup on click or touchend.
		const label = document.createElement("span");
		label.className = "lesson-return";
		label.textContent = "返回牌桌";
		layer.append(label);
	}
	const attack = (who = me) => enemy.useCard({ name: "sha", isCard: true, suit: "spade" }, who, false);
	const use = async (name, target, message, independent = false) => {
		say(message, "点【" + get.translation(name) + "】" + (target ? "，再点" + get.translation(target.name1) : "") + "，按确定。", () => {
			if (name === "juedou" && !me.countCards("h", name)) return focusCard("sha")();
			if (ui.selected.cards.length === 0) return focusCard(name)();
			if (target && !ui.selected.targets.includes(target)) return target;
		});
		const result = await me
			.chooseToUse({
				prompt: false,
				forced: !independent,
				filterCard: { name },
				lessonTarget: independent ? null : target,
				filterTarget: (c, p, t) => (!_status.event.lessonTarget || _status.event.lessonTarget === t) && lib.filter.filterTarget(c, p, t),
			})
			.forResult();
		return result.bool && (!target || result.targets?.includes(target));
	};
	const fail = reason => finish(false, reason);
	const clickArea = (node, message, preview = false) => {
		say(message, message, () => node);
		return new Promise(resolve => {
			node.addEventListener(
				lib.config.touchscreen ? "touchend" : "click",
				async e => {
					// Touch mode already opens details on touchend and can suppress click.
					e.preventDefault();
					e.stopImmediatePropagation();
					if (_status.longpressing) ui.click.longpresscancel.call(_status.longpressing);
					if (preview) {
						const popup = ui.window.querySelector(".poplayer") || ui.click.intro.call(node, e.changedTouches?.[0] ?? e);
						_status.clicked = false;
						if (popup) {
							markReturn(ui.window.querySelector(".poplayer"));
							lesson.guide.collapse();
							await _status.pauseManager.pause2;
						}
					}
					resolve();
				},
				{ once: true, capture: true }
			);
		});
	};

	_status.currentPhase = me;
	_status.gameStarted = true;
	ui.auto?.hide();
	game.showHistory();
	_status.initshown = true;
	for (const p of game.players) {
		// Avoid first-reveal bonuses and unrelated triggers in isolated drills.
		p._mingzhied = true;
		for (const skill of p.hiddenSkills.slice()) {
			if (chapter === 8 && p === me && skill === ["gz_wusheng", "gz_longdan", "gz_zhiheng", "gz_yiji"][step]) continue;
			p.removeSkillTrigger(skill);
			p.hiddenSkills.remove(skill);
		}
		if (chapter === 7 && step === 0) continue;
		if (chapter === 9 && step === 2 && p === game.players[4]) continue;
		p.$showCharacter(2, false);
	}
	const info = chapters[chapter - 1];
	let recap = info.steps[step] + "，练习完成。";
	switch (chapter) {
		case 1: {
			deal("sha", "shan", "tao");
			enemy.directgain([card("shan")]);
			if (!step) {
				await clickArea(me, "下方是你。头像旁的体力标记表示还能承受多少伤害。点自己的武将看详情，点「关闭」返回。", true);
				await clickArea(enemy, "上方是对手。你能看到他有几张牌，但看不到牌面。点一下对手。");
				await clickArea(me.getCards("h", "sha")[0], "下方是手牌。左上角是点数和花色。点【杀】查看说明，再点「返回牌桌」。", true);
				game.log("练习开始，你有三张手牌。");
				await explain("电脑右键或手机长按可以查看详情。想回顾发生了什么，可在快捷菜单打开记录。点「返回牌桌」返回。", "查看记录");
				ui.click.pause();
				if (_status.paused2) {
					markReturn(ui.window.querySelector(".pausedbg"));
					lesson.guide.collapse();
					await _status.pauseManager.pause2;
				}
				recap = "记住三个位置：下方看手牌，头像旁看体力，记录里回顾出牌。";
			} else {
				const sha = me.getCards("h", "sha")[0];
				say("点一下【杀】，再点它取消选中。", "先点手牌中的杀，不用点对手。", () => sha);
				let selected = false,
					cancelled = false;
				const observer = new MutationObserver(() => {
					if (sha.classList.contains("selected")) selected = true;
					else if (selected && me.getCards("h").includes(sha)) {
						cancelled = true;
						say("已取消。现在请点「结束回合」。", "在手牌上方找到结束回合。", () => _status.event.endButton);
					}
				});
				observer.observe(sha, { attributes: true, attributeFilter: ["class"] });
				await me.phaseUse();
				observer.disconnect();
				if (!cancelled || !me.getCards("h").includes(sha)) return fail("先点杀，再点同一张牌取消，不用打出去。最后点结束回合。");
			}
			break;
		}
		case 2:
			deal("sha", "shan", "tao");
			if (step === 1) {
				say("夏侯惇对你出杀。请打出【闪】抵挡，再点确定。", "点闪。桃能回血，但挡不住杀。", focusCard("shan"));
				await attack();
				if (me.isDamaged()) return fail("没出闪会受到伤害。再试一次，这次选闪。");
				recap = "你躲开了攻击，体力没有减少。即使没轮到你，也要留意出牌提示。";
			} else {
				if (!(await use("sha", enemy, step ? "轮到你了。自己试着攻击对手一次。" : "点【杀】，点夏侯惇，再点确定。对方没有闪，会掉一点体力。", !!step))) return fail("杀要先选牌，再选对手，最后确认。");
				recap = "命中！通常一个出牌阶段只能出一次杀。张飞等武将的技能可以改变次数，基础练习暂时关闭了技能。";
			}
			break;
		case 3:
			hp(me, 3);
			deal("sha", "shan", "shan", "sha");
			if (!step) {
				await explain("准备、判定后进入摸牌阶段。通常摸两张。看手牌从四张变成六张。", "摸牌");
				ui.cardPile.prepend(card("shan"), card("sha"));
				await me.phaseDraw();
				say("现在是出牌阶段。用杀攻击一次，再点结束回合。", "点杀，选对手，确定，再点结束回合。", () => (enemy.isDamaged() ? _status.event.endButton : playSha()));
				await me.phaseUse();
				if (!enemy.isDamaged()) return fail("你还没出杀。试试先让对方掉一点体力。");
				recap = "出牌结束后还要检查手牌。下一节从五张手牌开始。";
			} else {
				deal("shan");
				say("你有 3 点体力，通常留 3 张牌。请选出多余的 2 张弃掉，再点确定。", "弃掉两张，尽量留一张闪。", () => (ui.selected.cards.length < 2 ? focusCard("sha")() : null));
				await me.phaseDiscard();
				if (me.countCards("h") !== 3) return fail("再数数手牌和体力，试着留下三张牌。");
				recap = "你留下了三张手牌。弃牌后进入结束阶段，接着轮到下一位。";
			}
			break;
		case 4:
			if (step === 0) {
				hp(me, me.maxHp - 1);
				deal("tao");
				await use("tao", null, "你受伤了。点【桃】并确认，恢复一点体力。满体力时通常不能吃桃。");
			} else if (step === 1) {
				deal("jiu", "sha");
				await use("jiu", null, "先喝【酒】，加强本回合下一张杀。");
				await use("sha", enemy, "现在用杀攻击夏侯惇，观察他的体力。");
				recap = "酒让这次杀多造成了一点伤害。濒死时，酒还有另一个用法。";
			} else {
				const victim = step === 2 ? me : ally;
				const rescue = step === 2 ? "jiu" : "tao";
				hp(victim, 1);
				deal(rescue);
				say(step === 2 ? "你只剩一点体力。受伤到零时，请用【酒】救自己。" : "蜀国队友刘备即将濒死。等系统询问，用【桃】救他。酒只能救自己。", "点亮起的牌，再确定。", focusCard(rescue));
				await victim.damage(enemy);
				if (!victim.isAlive()) return fail("体力降到零会濒死。无人救助就会阵亡。请再练一次。");
				recap = "救回来了！体力恢复到一点，脱离濒死。";
			}
			break;
		case 5:
			if (step === 0) {
				deal("sha", "qinglong");
				await clickArea(far, "点曹操看看。他和你隔了一个座位，距离为 2。你现在攻击范围只有 1。");
				await use("qinglong", null, "装备【青龙偃月刀】扩大攻击范围。");
				await use("sha", far, "现在攻击范围为 " + me.getAttackRange() + "。请出杀攻击曹操。");
			} else if (step === 1) {
				deal("renwang");
				await use("renwang", null, "穿上【仁王盾】，看它如何挡下黑色的杀。");
				await attack();
				recap = "黑色的杀对你无效。遇到红色的杀，仍要准备出闪。";
			} else {
				await me.equip(card("qinglong"));
				deal("dawan", "zhuge");
				await use("dawan", null, "装备进攻坐骑【大宛】，你看别人近一格。防御坐骑则让别人看你远一格。");
				await use("zhuge", null, "换上【诸葛连弩】，观察原来的青龙偃月刀离开装备区。");
				recap = "新武器替换了旧武器。你和曹操现在的距离是 " + get.distance(me, far) + "。";
			}
			break;
		case 6:
			if (step === 0) {
				deal("wuzhong");
				ui.cardPile.prepend(card("sha"), card("shan"));
				await use("wuzhong", null, "点【无中生有】并确认，摸两张牌。");
			} else if (step < 3) {
				await enemy.equip(card("renwang"));
				const name = step === 1 ? "guohe" : "shunshou";
				deal(name);
				await use(name, enemy, step === 1 ? "对夏侯惇用【过河拆桥】，弃掉他的防具。" : "对相邻的夏侯惇用【顺手牵羊】，把他的防具拿到手里。");
			} else if (step === 3) {
				deal("juedou", "sha");
				enemy.directgain([card("sha")]);
				await use("juedou", enemy, "对夏侯惇用【决斗】。从他开始轮流出杀，轮到你就出杀，先出不了的受伤。");
				if (me.isDamaged()) return fail("决斗要用杀来回应。再试一次。");
			} else if (step === 4) {
				deal("sha", "shan");
				for (const [name, response] of [
					["nanman", "sha"],
					["wanjian", "shan"],
				]) {
					say(name === "nanman" ? "南蛮入侵来了！出【杀】应对。" : "万箭齐发来了！这次要出【闪】。", "点对应手牌，确认。", focusCard(response));
					await enemy.useCard(
						{ name, isCard: true },
						game.players.filter(p => p !== enemy)
					);
				}
				if (me.isDamaged()) return fail("南蛮用杀，万箭用闪。再试一次。");
			} else if (step === 5) {
				deal("wuxie");
				say("敌人对刘备用决斗。请使用【无懈可击】，抵消这张锦囊。", "点无懈可击，再确认。", focusCard("wuxie"));
				await enemy.useCard({ name: "juedou", isCard: true }, ally);
				if (ally.isDamaged()) return fail("这次队友受伤了。看到无懈可击的询问时点牌确认。");
			} else {
				deal("lebu", "bingliang");
				await use("lebu", enemy, "把【乐不思蜀】放到夏侯惇的判定区。判定不是红桃就跳过出牌阶段。");
				await use("bingliang", enemy, "再对他用【兵粮寸断】。判定不是梅花就跳过摸牌阶段。");
				ui.cardPile.prepend(card("sha"), card("sha"));
				await enemy.phaseJudge();
				recap = "两次判定都是黑桃。夏侯惇这回合会跳过摸牌和出牌阶段。";
			}
			break;
		case 7:
			if (step === 0) {
				await explain("两将体力上限相加再平分，余下半点记作半个阴阳鱼。现在大家都暗置，别人不知道你属于哪一方。", "明置主将");
				await me.showCharacter(0, undefined, true);
				await explain("看头像旁的「蜀」。别人现在知道你的势力了。实际对局中，亮将还会启用对应技能。", "明置副将");
				await me.showCharacter(1, undefined, true);
				ally.$showCharacter(2);
				recap = "刘备亮出了蜀国身份。他是你的队友。没亮将的人还有可能是朋友。";
			} else if (step === 1) {
				say("看势力标记。点一位与你同属蜀国的队友，再点确定。", "刘备与你同为蜀国。", () => aim(ally));
				const choice = await me.chooseTarget(true, (c, p, t) => t !== p).forResult();
				if (choice.targets?.[0] !== ally) return fail("看头像旁的势力标记，你是蜀国，刘备也是蜀国。");
				recap = "同势力一起争胜。人数过多时，后来亮将的角色可能成为野心家，要独自争胜。";
			} else {
				hp(enemy, 1);
				deal("sha");
				say("残局只剩你和一名魏将。他还剩一点体力，用杀击败他。", "点杀，选夏侯惇，再确认。");
				const victory = () => finish(true, "敌对势力全部出局，蜀国获胜！阵亡的蜀国队友也赢。击杀敌人通常有摸牌奖励，误杀队友则会失去手牌和装备。");
				lib.onover.push(victory);
				await use("sha", enemy, "用杀击败仅剩一点体力的魏将。");
				if (enemy.isDead() && !_status.over) victory();
				return;
			}
			break;
		case 8:
			if (step === 0) {
				deal(card("shan", "heart"));
				say("点技能【武圣】，选红色的闪当杀，攻击夏侯惇，再确定。", "关羽能将红色牌当杀。技能按钮在操作区。", () => (_status.event.skill ? (ui.selected.cards.length ? aim(enemy) : focusCard("shan")()) : skill("gz_wusheng")));
				await me.chooseToUse({ filterCard: c => c.name === "sha", forced: true, prompt: false });
				if (!enemy.isDamaged()) return fail("点武圣后选红色手牌，再点夏侯惇。");
			} else if (step === 1) {
				deal("sha");
				say("赵云没有闪。被攻击时点【龙胆】，把杀当闪打出。", "龙胆可以在杀和闪之间转换。", () => (_status.event.skill ? focusCard("sha")() : skill("gz_longdan")));
				await attack();
				if (me.isDamaged()) return fail("先点龙胆，再选杀来挡住攻击。");
			} else if (step === 2) {
				deal("shan", "shan");
				ui.cardPile.prepend(card("shan"), card("shan"), card("shan"));
				say("主动技能要自己点。用孙权的【制衡】换掉两张闪，确认后结束回合。", "点制衡，选两张手牌，点确定。弃掉全部手牌可多摸一张。", () => (me.countCards("h") === 3 ? _status.event.endButton : _status.event.skill ? focusCard("shan")() : skill("gz_zhiheng")));
				await me.phaseUse();
				if (me.countCards("h") !== 3) return fail("把两张闪一起用制衡换掉，可换来三张牌。");
			} else {
				lib.config.autoskilllist = [...lib.config.autoskilllist, "gz_yiji"];
				ui.cardPile.prepend(card("sha"), card("shan"));
				say("郭嘉受伤后会询问是否发动【遗计】。确认发动，选牌，再选自己或魏国队友获得牌。", "两张牌可以一起给同一个人。锁定技则通常自动生效。", () => (_status.event.name === "chooseTarget" && !ui.selected.targets.length ? ally : null));
				await me.damage(enemy);
				if (me.countCards("h") + ally.countCards("h") !== 2) return fail("发动遗计，把两张牌交给自己或魏国队友曹操。");
				recap = "主动技能自己点，触发技能看提示。锁定技通常自动生效，例如张飞的咆哮会改变出杀次数。";
			}
			break;
		case 9:
			if (step === 0) {
				hp(me, 3);
				hp(ally, 1);
				deal("tao");
				say("你和刘备都受伤了，刘备马上还会受伤。只有一张桃，要现在吃吗？决定后结束回合。", "留桃，直接结束回合。等刘备濒死再用桃。", () => _status.event.endButton);
				await me.phaseUse();
				say("刘备濒死了。现在用桃救他。", "点桃，再确定。", focusCard("tao"));
				await ally.damage(enemy);
				if (ally.isDead()) return fail("队友只剩一点体力。先留着桃，等他濒死再救。");
			} else if (step === 1) {
				await ally.addJudge(card("lebu"));
				deal("guohe");
				if (!(await use("guohe", ally, "刘备中了乐不思蜀。用手里的锦囊帮他移除判定区的牌。", true))) return fail("过河拆桥也能对队友用。选刘备，拆掉乐不思蜀。");
			} else {
				hp(ally, 1);
				hp(enemy, 1);
				deal("nanman", "sha");
				say("队友只剩一点体力，还有人没亮将。选一张牌击败相邻的残血魏将，避免误伤。", "南蛮入侵会连队友一起打。用杀攻击夏侯惇。", playSha);
				await me.chooseToUse({ prompt: false });
				if (!enemy.isDead() || ally.isDead() || !me.countCards("h", "nanman")) return fail("南蛮会伤及队友。选杀，集中攻击只剩一点体力的魏将。");
				recap = "你保住了队友，也消灭了敌人。看不清身份时，先观察再决定是否用群体锦囊。";
			}
	}
	if (step + 1 === info.steps.length) return finish(true, recap);
	saveLesson(chapter, step + 1);
	await explain(recap, "下一节 · " + info.steps[step + 1]);
	leave(chapter + "/" + (step + 1));
}
