export function assertState(actual, expect, trace) {
	if (!Object.keys(expect).length) throw Error("至少需要一条断言");
	for (const [key, value] of Object.entries(expect)) {
		if (key === "hasSkills") {
			for (const [name, expected] of Object.entries(value)) {
				if (actual.activeSkills.includes(name) !== expected) throw Error(name + " 持有状态应为 " + expected);
			}
			continue;
		}
		if (key === "skills") {
			for (const [skill, expected] of Object.entries(value)) {
				const count = trace.filter(entry => entry.event === skill).length;
				if (count !== expected) throw Error(skill + " 发动次数应为 " + expected + "，实际 " + count);
			}
			continue;
		}
		const expected = Array.isArray(value) && !["deck", "phases", "orders"].includes(key) ? value.slice().sort() : value;
		if (!(key in actual) || JSON.stringify(expected) !== JSON.stringify(actual[key])) {
			throw Error(key + " 期望 " + JSON.stringify(expected) + " 实际 " + JSON.stringify(actual[key]));
		}
	}
}
