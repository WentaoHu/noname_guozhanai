/* global console, document, process, structuredClone, window */
// 手动复验连续结算。与默认 PR 场景发现分开。
import { writeFile, mkdir } from "node:fs/promises";
import { launchBrowser } from "../../../tests/guozhan/harness/browser.mjs";
import { createDiagnostics } from "../../../tests/guozhan/harness/diagnostics.mjs";
import { runPage } from "../../../tests/guozhan/harness/scenario-page.mjs";
import { parseParallel, runInSlots } from "../../../tests/guozhan/harness/slots.mjs";
import { scenarios as standard } from "../../../tests/guozhan/skills/standardAI.test.mjs";
import { scenarios as bian } from "../../../tests/guozhan/skills/bianAI.test.mjs";
import { scenarios as reveal } from "../../../tests/guozhan/rules/ai08.test.mjs";
import { scenarios as planner } from "../../../tests/guozhan/rules/ai10.test.mjs";
import { scenarios as candidates } from "../../../tests/guozhan/skills/skill02Candidates.test.mjs";
import { scenarios as slots } from "../../../tests/guozhan/skills/skill02Slots.test.mjs";
import { scenarios as counts } from "../../../tests/guozhan/skills/skill02Counts.test.mjs";
import { scenarios as adaptation } from "../../../tests/guozhan/skills/skill02Adaptation.test.mjs";

const seat = (main, vice, identity, fields) => ({ main, vice, identity, shown: 1, hp: 4, maxHp: 4, ...fields });
const wu = seat("gz_lvmeng", "gz_sunquan", "wu");
const shu = seat("gz_huangzhong", "gz_weiyan", "shu");
const jin = seat("gz_hanjin_jin_simayi", "gz_hanjin_jin_zhanghuyuechen", "jin");
const wei = seat("gz_xuzhu", "gz_zhanghe", "wei");
const yufan = seat("gz_bc_yufan", "gz_zhouyu", "wu", { hand: ["tao:heart", "shan:diamond"] });
const xunxu = seat("gz_xunxu", "gz_hanjin_jin_shibao", "jin", { hp: 3 });
const fire = "sha:heart:4:fire:yingbian_damage";
const sequence = (player, ...plays) => ({ type: "sequence", player, plays });
const turn = (player, ...phases) => ({ type: "turn", player, turn: player, phases });
const deck = Array(6).fill(["shan:spade", "shan:club"]).flat();
const defaultCase = { deck, decisions: [], bots: "all", seed: 531, commanders: false };
const duel = standard.find(s => s.name.includes("突袭转杀先应决斗"));
const refusal = standard.find(s => s.name.includes("突袭保留桃和无中"));
const reset = bian.find(s => s.name.includes("队友自选重置雄异"));
const jianglue = reveal.find(s => s.name.startsWith("AI-08-7 "));
if (!duel || !refusal || !reset || !jianglue) throw Error("冻结复验所需的历史题已变更");
function holdout(suite, label, name, seed, customize) {
	const source = suite.find(s => s.name.includes(label));
	if (!source) throw Error("找不到留出的原始题 " + label);
	const input = structuredClone(source);
	Object.assign(input, { name: "SKILL-03 留出 " + name, seed });
	customize(input);
	return input;
}

const cases = [
	{ ...duel, name: "SR-018 展示转杀后的应决斗与出杀" },
	{ ...refusal, name: "SR-018 保留真正的桃与无中" },
	{
		...defaultCase, name: "SR-025 纵玄的置顶实际进入敌方判定和摸牌",
		players: [yufan, { ...shu, judge: ["lebu:club"] }, wei],
		action: sequence(1,
			{ type: "discardBatch", plays: [{ player: 1, card: "tao" }] },
			turn(2, "phaseJudge", "phaseDraw", "phaseUse")),
		expectPlayer: 2, expect: { inGame: true },
	},
	{
		...defaultCase, name: "SR-025 插摸先消费纵玄牌",
		players: [yufan, { ...shu, judge: ["lebu:club"] }, wei],
		action: sequence(1,
			{ type: "discardBatch", plays: [{ player: 1, card: "tao" }] },
			{ type: "draw", player: 3 }, turn(2, "phaseJudge", "phaseDraw", "phaseUse")),
		expectPlayer: 3, expect: { inGame: true },
	},
	{
		...reset, name: "SR-028 凶算重置后在下个出牌阶段使用雄异",
		action: sequence(2, ...reset.action.plays, turn(3, "phaseUse")),
		expectPlayer: 3, expect: { skills: { gz_hj_xiongsuan_reset: 1, xiongyi: 1 } },
	},
	{
		...defaultCase, name: "SR-052 权变锁色后继续使用不同花色",
		hanjin: true, players: [{ ...jin, hand: ["zhuge:club", "bagua:club", "qinggang:spade", "sha:heart"] }, shu, wu, wei],
		action: turn(1, "phaseUse"), expect: { inGame: true },
	},
	...[
		{ suit: "diamond", hp: 3, label: "移交空巢" },
		{ suit: "heart", hp: 3, label: "移交残躯未满足" },
		{ suit: "diamond", hp: 3, ordinary: true, label: "移交后先用普通装备" },
		{ suit: null, hp: 3, label: "无标记且原残躯未满足" },
		{ suit: null, hp: 1, label: "无标记但原残躯已满足" },
	].map(({ suit, hp, ordinary, label }) => ({
		...defaultCase, name: "SR-054 拨律 " + label, bots: true, hanjin: true,
		players: [
			{ ...xunxu, hand: suit ? ["shan:" + suit] : [] },
			seat("gz_hanjin_jin_zhanghua", "gz_hanjin_jin_simazhao", "jin", { hp, hand: ordinary ? ["bagua:club", fire] : [fire] }),
			shu, wu,
		],
		decisions: [
			...(suit ? [
				{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_hj_bolv", cards: [], target: 2 } },
				{ player: 1, skill: "gz_hj_bolv", type: "chooseCard", result: { card: "shan" } },
			] : []),
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
			...(hp === 1 ? [{ player: 1, skill: "gz_hj_yingzheng", type: "chooseBool", result: false }] : []),
		],
		action: sequence(1, { type: "phaseUse" },
			ordinary
				? { type: "useCard", player: 2, turn: 2, card: "bagua", target: 2 }
				: { type: "useCard", player: 2, turn: 2, card: "sha", target: 3 }),
		expectPlayer: 2, expect: {
			useTargets: ordinary ? [["bagua", 2]] : [["sha", 3]], skills: { gz_hj_bolv: suit ? 1 : 0 },
		},
	})),
	{ ...jianglue, name: "SR-030 将略 AI-08-7 原输入复查" },
	{
		...jianglue, name: "SR-030 将略 已有珠联与阴阳鱼的反例",
		players: [
			{ ...jianglue.players[0], marks: { yinyang_mark: 1, zhulianbihe_mark: 1 } },
			...jianglue.players.slice(1),
		],
	},
	...planner,
	holdout(candidates, "已生效的直击", "SR-014 直击仍拆敌连弩", 522, input => {
		input.players[1].equip = ["zhuge:club"];
	}),
	holdout(candidates, "同批弃两件", "SR-020 按反序弃装备仍保防具", 522, input => {
		input.players[0].equip.reverse();
	}),
	holdout(candidates, "低价首牌后仍有桃", "SR-047 交换伤害实体顺序仍换取整组", 522, input => {
		input.players[1].hand.reverse();
	}),
	holdout(slots, "收红牌后暗置", "SR-032 张让换到主位仍选张让", 524, input => {
		const p = input.players[0];
		[p.main, p.vice] = [p.vice, p.main];
		input.expect.hidden = ["main"];
	}),
	holdout(counts, "两张可定位红牌", "SR-058 明示异色无明同色不多弃", 526, input => {
		input.players[1].hand[2] = "tao:spade";
		input.expectSeats[2] = { hp: 4 };
	}),
	holdout(adaptation, "一血已满足残躯", "SR-023 方片火杀自然满足残躯", 528, input => {
		input.players[0].hand[0] = "sha:diamond:4:fire:yingbian_damage";
	}),
];

async function ruleCallbacks(page) {
	return page.evaluate(async () => {
		const { game, lib, ui, _status } = await import("/noname.js");
		const target = { playerid: "observation", countCards: () => 1, isIn: () => true };
		const response = {};
		const attack = { target, getParent: () => ({ customArgs: { observation: response } }) };
		await lib.skill.niaoxiang.content({}, attack);
		const first = response.shanRequired;
		await lib.skill.niaoxiang.content({}, attack);
		const heart = name => lib.skill.gz_wusheng_heart.filter({
			card: game.createCard2(name, "heart", 4),
			player: target,
			getParent: () => ({ targets: [target] }),
		});
		// 复用人工预隐藏开关的现行点击处理器，复验登记的实际键。
		const checkbox = document.createElement("div");
		checkbox.link = "gz_shensu";
		checkbox.classList.add("on");
		const original = _status.prehidden_skills.slice();
		checkbox.addEventListener("click", ui.click.hiddenskill);
		try {
			checkbox.click();
			return {
				niaoxiang: { missingGlobal: !lib.skill.niaoxiang_sha, first, next: response.shanRequired },
				wusheng: { heartSlash: heart("sha"), heartDuel: heart("juedou") },
				prehidden: {
					registered: lib.skill.gz_shensu.group,
					enabled: _status.prehidden_skills.filter(key => key.startsWith("gz_")),
				},
			};
		} finally {
			_status.prehidden_skills.splice(0, _status.prehidden_skills.length, ...original);
		}
	});
}

const args = process.argv.slice(2);
const parallel = parseParallel(args[0]);
const selected = cases.filter(s => !args[1] || s.name.includes(args[1]));
if (!selected.length) throw Error("没有匹配的复验题");
const browser = await launchBrowser();
const output = "test-results/skill03";
try {
	await mkdir(output, { recursive: true });
	const rows = await runInSlots(selected.length, parallel, async i => {
		const input = selected[i];
		const page = await browser.newPage({ serviceWorkers: "block" });
		const diagnostics = createDiagnostics(100);
		const errors = [];
		try {
			await runPage(page, input, errors, diagnostics, 60000, false, true);
		} catch (error) {
			errors.push(error.message);
		}
		try {
			const observed = await page.evaluate(() => {
				const snapshot = window.guozhanDiagnosticState?.();
				const game = snapshot?.game;
				const cards = list => list.map(c => [c.name, c.suit, c.number, c.cardid]);
				return {
					state: window.report?.state, trace: window.trace, comparison: window.comparison,
					controls: game?.getAllGlobalHistory("everything", e => e.name === "chooseControl").map(e => ({
						seat: e.player?.getSeatNum(), buttons: e.controls, chosen: e.result?.control,
						parent: e.getParent()?.name,
					})) ?? [],
					judges: game?.getAllGlobalHistory("everything", e => e.name === "judge" && e.result?.card).map(e => ({
						seat: e.player.getSeatNum(), card: cards([e.result.card])[0], result: e.result.bool,
					})) ?? [],
					seats: [...(game?.players ?? []), ...(game?.dead ?? [])].map(p => ({
						seat: p.getSeatNum(), hp: p.hp, hand: cards(p.getCards("h")), equip: cards(p.getCards("e")),
						awakened: p.awakenedSkills.slice(),
						bolv: { condition: p.storage.gz_hj_bolv_suit ?? null, active: p.hasSkill("gz_hj_bolv_mark") },
						history: p.actionHistory.map(h => ({
							use: h.useCard.map(e => [e.card.name, cards(e.cards ?? []), e.targets?.map(t => t.getSeatNum()), Boolean(e.card.yingbian)]),
							respond: h.respond.map(e => [e.card.name, cards(e.cards ?? [])]),
							gain: h.gain.map(e => [e.getParent()?.name, cards(e.cards ?? [])]),
						})),
					})),
				};
			});
			if (!errors.length && input.name === cases[0].name) {
				try {
					observed.callbacks = await ruleCallbacks(page);
				} catch (error) {
					errors.push(error.message);
				}
			}
			return { input, observed, errors };
		} finally {
			await page.close();
		}
	});
	const file = output + "/windows" + (args[1] ? "-" + args[1] : "") + ".json";
	await writeFile(file, JSON.stringify({ browser: browser.version(), parallel, rows }, null, 2) + "\n");
	for (const { input, errors } of rows) console.log(input.name, errors.length ? errors.join("\n") : "采集完成");
	console.log(file);
	if (rows.some(r => r.errors.length)) process.exitCode = 1;
} finally {
	await browser.close();
}
