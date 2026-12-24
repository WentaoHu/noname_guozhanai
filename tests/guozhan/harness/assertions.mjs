export function assertState(actual, expect, trace) {
	if (!Object.keys(expect).length) throw Error("至少需要一条断言");
	for (const [key, value] of Object.entries(expect)) {
		if (key === "skills") {
			for (const [skill, expected] of Object.entries(value)) {
				const count = trace.filter(entry => entry.event === skill).length;
				if (count !== expected) throw Error(skill + " 发动次数应为 " + expected + "，实际 " + count);
			}
			continue;
		}
		const expected = Array.isArray(value) && !["deck", "phases"].includes(key) ? value.slice().sort() : value;
		if (!(key in actual) || JSON.stringify(expected) !== JSON.stringify(actual[key])) {
			throw Error(key + " 期望 " + JSON.stringify(expected) + " 实际 " + JSON.stringify(actual[key]));
		}
	}
}
