// 在仓库根目录运行。只有 --import 会从旧音频库补入文件，已有国战配音始终优先。
import { copyFile, mkdir, readdir, readFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const importing = process.argv.includes("--import");

async function dependencies() {
	const browser = await launchBrowser();
	try {
		const page = await browser.newPage({ serviceWorkers: "block" });
		const styles = [];
		page.on("response", response => {
			if (new URL(response.url()).pathname.startsWith("/theme/style/card/") || response.url() === origin + "/theme/style/card") {
				styles.push([response.url(), response.status()]);
			}
		});
		await serveGuozhan(page, "harness/audio.mjs");
		await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
		await page.goto(origin + "/");
		await page.locator('#splash > div[link="guozhan"]').click();
		await page.waitForFunction(() => window.report);
		const report = await page.evaluate(() => window.report);
		if (report.error) throw Error(report.error);
		if (!styles.some(([url, status]) => url.endsWith("/default.css") && status === 200) || styles.some(([, status]) => status >= 400)) {
			throw Error("卡牌样式加载异常 " + JSON.stringify(styles));
		}
		if (!importing) {
			// 验证网页实际能取回并解码音频，涵盖技能获得、跨包配音、阵亡和基本牌。
			await page.evaluate(async voiceFiles => {
				const response = await fetch("/image/character/default_silhouette_male.jpg");
				if (!response.ok) throw Error("网页缺少默认男性剪影");
				const portrait = await createImageBitmap(await response.blob());
				portrait.close();
				const context = new AudioContext();
				try {
					for (const file of new Set([...voiceFiles, "skill/shelie1.mp3", "skill/olshandao1.mp3", "die/caocao.mp3", "die/mateng.mp3", "skill/zhiheng1.mp3", "skill/zhiheng2.mp3", "effect/recover.mp3", "card/male/sha.mp3", "card/female/shan.mp3"])) {
						const response = await fetch("/audio/" + file);
						if (!response.ok) throw Error("无法读取 " + file);
						await context.decodeAudioData(await response.arrayBuffer());
					}
				} finally {
					await context.close();
				}
			}, [...report.generalVoiceFiles, ...report.equipmentFiles]);
		}
		return report;
	} finally {
		await browser.close();
	}
}

async function list(root) {
	const entries = await readdir(root, { recursive: true, withFileTypes: true });
	return new Set(entries.filter(entry => entry.isFile()).map(entry =>
		relative(root, resolve(entry.parentPath, entry.name)).replaceAll("\\", "/")
	));
}

const pack = resolve("assets/guozhan/audio");
const { files, generals, soldiers, followers, skills, generalVoiceFiles, equipmentFiles, equipmentCards } = await dependencies();
if (followers !== 26 || !skills || !files.length) throw Error("请核对国战翼从和技能清单");
const required = new Set(files);

// 只保留当前能解析到的技能和阵亡文件。旧库缺少的默认语音不据此虚构文件。
function used(path) {
	if (required.has(path)) return true;
	// 结算、伤害和互动道具会拼接音效名，小游戏和音游曲目不进入国战。
	return /^effect\/(damage|hujia_damage|die_|throw_|draw|equip|link|discard|judge|lose|recover|tie|win)/.test(path);
}

if (importing) await mkdir(pack, { recursive: true });
const stored = await list(pack);
if (!equipmentCards || !equipmentFiles?.length) throw Error("装备语音审计没有覆盖任何装备");
const missingEquipment = equipmentFiles.filter(file => !stored.has(file));
if (missingEquipment.length && !importing) throw Error("装备语音缺失 " + missingEquipment.join(", "));
const missingGeneral = generalVoiceFiles.filter(file => !stored.has(file));
if (!importing && missingGeneral.length) throw Error("Missing standalone general audio: " + missingGeneral.join(", "));
const extra = [...stored].filter(file => !used(file));
if (extra.length) throw Error("请核对范围外音频 " + extra.join(", "));

if (importing || process.argv.includes("--compare")) {
	const legacy = resolve("apps/core/audio");
	const available = await list(legacy);
	const additions = [...available].filter(file => used(file) && !stored.has(file));
	if (!importing && additions.length) throw Error("国战库尚未收录 " + additions.join(", "));
	for (const file of additions) {
		const dest = resolve(pack, file);
		await mkdir(dirname(dest), { recursive: true });
		await copyFile(resolve(legacy, file), dest);
	}
	console.log({ generals, soldiers, followers, skills, imported: additions.length });
}
if (!importing) {
	const published = resolve("dist/web/audio");
	const actual = await list(published);
	const index = JSON.parse(await readFile("dist/web/web-files.json", "utf8"));
	for (const file of stored) {
		const split = file.lastIndexOf("/");
		const dir = "audio/" + file.slice(0, split);
		if (!actual.has(file) || !index[dir]?.[1].includes(file.slice(split + 1))) throw Error("网页缺少 " + file);
	}
	if (actual.size !== stored.size) throw Error("网页包存在额外音频");
	console.log({ generals, soldiers, followers, skills, equipmentCards, equipmentAudio: equipmentFiles.length, generalAudio: generalVoiceFiles.length, files: stored.size });
}
