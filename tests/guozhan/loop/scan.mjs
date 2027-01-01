// Inventory only. Never rewrite source or infer tunability from a literal.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import ts from "typescript";

const root = "apps/core/mode/guozhan/src/";
const comparisons = new Set(["<", "<=", ">", ">="]);
const arithmetic = new Set(["*", "/", "*=", "/="]);
export function inspect(file, text) {
	const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
	if (tree.parseDiagnostics.length) throw Error("Cannot parse " + file);
	const result = [];
	function walk(node, owner) {
		if (ts.isFunctionLike(node)) owner = node.name?.getText(tree) ?? node.parent.name?.getText(tree) ?? owner;
		if (ts.isNumericLiteral(node)) {
			const signed = ts.isPrefixUnaryExpression(node.parent) && node.parent.operator === ts.SyntaxKind.MinusToken;
			const term = signed ? node.parent : node;
			const parent = term.parent;
			const op = ts.isBinaryExpression(parent) && parent.operatorToken.getText(tree);
			const value = Number(node.text) * (signed ? -1 : 1);
			const { line, character } = tree.getLineAndCharacterOfPosition(term.getStart(tree));
			let category = "其他常量";
			if (arithmetic.has(op) && Math.abs(value) !== 1 && value !== 0) category = "倍率线索";
			if (comparisons.has(op)) category = "阈值线索";
			const context = parent.getText(tree).replace(/\s+/g, " ").slice(0, 160);
			result.push({ file, owner, line: line + 1, column: character + 1, category, value, context });
		}
		ts.forEachChild(node, child => walk(child, owner));
	}
	walk(tree, "(module)");
	return result;
}
export function scan() {
	const files = ["patch/get.js", ...readdirSync(root + "ai", { recursive: true })
		.filter(f => f.endsWith(".js")).map(f => "ai/" + f.replaceAll("\\", "/"))].sort();
	const entries = files.flatMap(f => inspect(f, readFileSync(root + f, "utf8")));
	const counts = Object.fromEntries(Object.entries(Object.groupBy(entries, e => e.category)).map(([k, v]) => [k, v.length]));
	return { root, files, counts, entries };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	const data = scan();
	writeFileSync(process.argv[2], JSON.stringify(data, null, 2), { flag: "wx" });
	console.log("Common AI 数值清点", data.files.length, "个文件", data.counts, "。线索需人工核实，不自动开放。");
}
