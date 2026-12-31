import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage({ serviceWorkers: "block" });
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin + "/");
	await page.locator('#splash > div[link="guozhan"]').waitFor();
	const result = await page.evaluate(async () => {
		const { get, lib, ui, _status } = await import("/noname.js");
		const { commanderSkills } = await import("/mode/guozhan/src/commanders.js");
		const giver = ui.create.player();
		const receiver = ui.create.player();
		giver.playerid = "piganlidan-giver";
		const slash = { name: "sha", suit: "diamond", number: 11 };
		const originalTarget = {};
		const inGiverRange = {};
		const outsideGiverRange = {};
		const disabledTarget = {};
		giver.inRange = target => target === inGiverRange || target === disabledTarget;
		receiver.inRange = target => target === outsideGiverRange;
		giver.chooseButton = () => ({ set: () => ({ forResult: async () => ({ bool: true, links: [slash] }) }) });
		giver.chooseTarget = () => {
			const choice = {
				set: () => choice,
				forResult: async () => ({ bool: true, targets: [receiver] }),
			};
			return choice;
		};
		receiver.gain = () => {};
		receiver.isIn = () => true;
		let args;
		receiver.chooseToUse = options => { args = [options]; };
		get.position = () => "d";
		// Exercise the skill itself and the same serializer used by GameEvent.send.
		await commanderSkills.gz_piganlidan.content(null, { card: slash, cards: [slash], targets: [originalTarget] }, giver);
		const wireArgs = JSON.parse(JSON.stringify(get.stringifiedResult(args)));
		lib.playerOL = { [giver.playerid]: giver };
		const [options] = get.parsedResult(wireArgs);
		const event = Object.assign(new lib.element.GameEvent("chooseToUse", false), options, { player: receiver });
		_status.event = event;
		lib.filter.targetEnabled = (_card, user, target) => user === receiver && target !== disabledTarget;
		get.effect = (_target, _card, user, viewer) => user === receiver && viewer === receiver ? 3 : -1;
		return {
			inRange: event.filterTarget(slash, receiver, inGiverRange),
			outOfRange: event.filterTarget(slash, receiver, outsideGiverRange),
			disabled: event.filterTarget(slash, receiver, disabledTarget),
			aiScore: event.ai2(inGiverRange),
			noTargetScore: event.ai2(),
		};
	});
	assert.deepEqual(result, { inRange: true, outOfRange: false, disabled: false, aiScore: 3, noTargetScore: 1 });
	console.log("PASS 披肝沥胆联机传输后按周仓攻击范围选目标，AI 从受赠者视角评分");
} finally {
	await browser.close();
}
