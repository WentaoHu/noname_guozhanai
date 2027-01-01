import { runPage } from "../harness/scenario-page.mjs";
import { createDiagnostics } from "../harness/diagnostics.mjs";
import { runInSlots } from "../harness/slots.mjs";
import { writeFile } from "node:fs/promises";
export async function run(browser, cases, weights, probe, dir, parallel) {
	let completed = 0;
	return runInSlots(cases.length, parallel, async i => {
		const { id, scenario } = cases[i];
		const diagnostics = createDiagnostics(60), errors = [];
		const page = await browser.newPage({ serviceWorkers: "block" });
		try {
			const result = await runPage(page, { ...scenario, commonLoop: { weights, probe } }, errors, diagnostics, 45000, true, true);
			await writeFile(dir + "/" + id + ".json", JSON.stringify(result), { flag: "wx" });
			if (++completed % 10 === 0 || completed === cases.length) console.log(dir, completed + "/" + cases.length);
			return result;
		} catch (e) {
			await writeFile(dir + "/" + id + ".error.json", JSON.stringify({ errors, diagnostics, stack: e.stack }));
			throw Error(id + " " + e.stack);
		} finally { await page.close(); }
	});
}
