import { readFileSync, readdirSync } from "node:fs";
import { posix as path } from "node:path";
import ts from "typescript";

const mode = "mode/guozhan/";
const ai = mode + "src/ai/";
const draft = ai + "draft/selection.js";
const context = ai + "context.js";
const queries = ai + "queries.js";
const board = ai + "strategy/board.js";
const rescue = mode + "src/skill/character/shiRescue.js";
const retired = { module: draft, name: "scoreDraftPair", replacement: "draftRank" };

// Preserve only the specific bindings still used by each caller.
const exceptions = [
	{ from: ai + "commander.js", to: rescue, names: ["visibleSkill"],
		reason: "统领估值还通过原位读取公开技能", test: "tests/guozhan/ai05.test.mjs",
		review: "统领改用 ai/knowledge/index.js 的原始导出时移除" },
	{ from: board, to: rescue, names: ["publicRevival", "visibleSkill"],
		reason: "击杀评价沿用公开复活和技能可见性判断", test: "tests/guozhan/rules/ai07.test.mjs",
		review: "将公开复活提取到公共层并验证涅槃、不屈和心计时移除" },
	{ from: ai + "planner/index.js", to: rescue, names: ["publicRevival"],
		reason: "规划器沿用公开复活作为击杀的条件", test: "tests/guozhan/rules/ai10.test.mjs",
		review: "规划器改从公共层查询相同复活条件时移除" },
	{ from: ai + "planner/skills.js", to: mode + "src/skill/character/jinArsenalAI.js", names: ["distinctZones"],
		reason: "李秀誓众在追加目标时复用各目标牌数互异的判断", test: "tests/guozhan/skills/ai10.test.mjs",
		review: "誓众改用公共牌数查询或相应规划退出时移除" },
	{ from: ai + "planner/skills.js", to: mode + "src/skill/character/hanjinFormationAI.js", names: ["keepDefense"],
		reason: "破竹和三陈复原估值复用原选材的防御保留分", test: "tests/guozhan/skills/ai10.test.mjs",
		review: "共享同一选材入口或退出破竹与三陈规划时移除" },
];

const isResource = file => [context, queries, ai + "tactical.js"].includes(file) || file.startsWith(ai + "knowledge/");
const isSkillOrPatch = file => /^(skill\/|patch\/|commanders\.js$)/.test(file.replace(mode + "src/", ""));
const composite = new Set(["effect", "effect_use", "damageEffect", "recoverEffect", "attitude2", "rawAttitude",
	"realAttitude", "guozhanThreat", "guozhanCampThreat", "guozhanFocus", "guozhanFocusScore", "guozhanAttackScore",
	"guozhanReveal", "guozhanRevealControl", "cacheOrder", "cacheEffectUse"]);
const owns = (node, name) => node?.name?.text === name;
const localPath = (file, specifier) => specifier.startsWith("./") || specifier.startsWith("../")
	? path.normalize(path.join(path.dirname(file), specifier))
	: specifier.startsWith("/" + mode) ? specifier.slice(1) : null;
const literal = node => node && ts.isStringLiteralLike(node) ? node.text : null;
const keyFor = (from, to, names) => JSON.stringify([from, to, [...names].sort()]);

function visit(node, check) {
	check(node);
	ts.forEachChild(node, child => visit(child, check));
}

function dependency(node) {
	if (ts.isImportDeclaration(node)) {
		const clause = node.importClause, bindings = clause?.namedBindings;
		const names = clause?.name ? ["default"] : [];
		if (bindings) names.push(...(ts.isNamespaceImport(bindings) ? ["*"] :
			bindings.elements.map(entry => (entry.propertyName ?? entry.name).text)));
		return [literal(node.moduleSpecifier), names];
	}
	if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
		const clause = node.exportClause;
		return [literal(node.moduleSpecifier), clause && ts.isNamedExports(clause) ?
			clause.elements.map(entry => (entry.propertyName ?? entry.name).text) : ["*"]];
	}
	if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) return [literal(node.arguments[0]), ["*"]];
}

function property(node) {
	if (ts.isPropertyAccessExpression(node)) return node.name.text;
	if (ts.isElementAccessExpression(node)) return literal(node.argumentExpression);
}

function importOrigin(node, checker) {
	if (!ts.isIdentifier(node)) return;
	const decl = checker.getSymbolAtLocation(node)?.declarations?.[0];
	if (decl && ts.isNamespaceImport(decl)) return [decl.parent.parent.moduleSpecifier.text, "*"];
	if (decl && ts.isImportSpecifier(decl)) {
		return [decl.parent.parent.parent.moduleSpecifier.text, (decl.propertyName ?? decl.name).text];
	}
}

function moduleObject(node, checker) {
	const origin = importOrigin(node, checker);
	if (origin?.[1] === "*") return origin[0];
	if (ts.isAwaitExpression(node) || ts.isParenthesizedExpression(node)) return moduleObject(node.expression, checker);
	if (ts.isIdentifier(node)) {
		const decl = checker.getSymbolAtLocation(node)?.valueDeclaration;
		if (decl && ts.isVariableDeclaration(decl) && decl.initializer) {
			const value = ts.isAwaitExpression(decl.initializer) ? decl.initializer.expression : decl.initializer;
			return dependency(value)?.[0];
		}
	}
	return dependency(node)?.[0];
}

function engineGetter(node, file, checker) {
	if (importOrigin(node, checker)?.join(":") === "noname:get") return true;
	if (property(node) === "get" && moduleObject(node.expression, checker) === "noname") return true;
	const decl = ts.isIdentifier(node) && checker.getSymbolAtLocation(node)?.valueDeclaration;
	return file === context && decl && ts.isParameter(decl) && owns(decl.parent, "createDecisionContext") && decl.parent.parameters[1] === decl;
}

function ancestor(node, predicate) {
	for (; node; node = node.parent) if (predicate(node)) return true;
	return false;
}

// The attitude path enters board(), which shares a file with action scoring.
function boardReaders(file, checker) {
	const entry = file.statements.find(node => ts.isFunctionDeclaration(node) && owns(node, "board"));
	const readers = new Set(entry ? [entry] : []);
	for (const reader of readers) {
		visit(reader, node => {
			if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return;
			const decl = checker.getSymbolAtLocation(node.expression)?.valueDeclaration;
			if (decl?.getSourceFile() !== file) return;
			if (ts.isFunctionDeclaration(decl)) readers.add(decl);
			if (ts.isVariableDeclaration(decl) && decl.initializer && ts.isFunctionLike(decl.initializer)) readers.add(decl.initializer);
		});
	}
	return readers;
}

// Compare syntax rather than source formatting for selected shared policies.
function bodyFingerprint(node) {
	const tokens = [];
	function append(child) {
		const children = child.getChildren();
		if (children.length) children.forEach(append);
		else if (!ts.isSyntaxList(child)) tokens.push(child.getText());
	}
	append(node);
	return JSON.stringify(tokens);
}

export function inspect(sources, exemptions, hasTest) {
	const options = { allowJs: true, noResolve: true, noLib: true, types: [], target: ts.ScriptTarget.Latest };
	const host = ts.createCompilerHost(options);
	host.getSourceFile = (name, version) => sources.has(name) ? ts.createSourceFile(name, sources.get(name), version, true) : undefined;
	const program = ts.createProgram([...sources.keys()], options, host);
	const checker = program.getTypeChecker();
	const diagnostics = [];
	const rules = new Map();
	for (const entry of exemptions) {
		const { from, to, names, reason, test, review } = entry;
		const label = from + " → " + to;
		if (!names?.length || !reason?.trim() || !review?.trim() || !test || !hasTest(test)) {
			diagnostics.push(`例外 ${label} 缺少导入符号、原因、现有测试或复查条件`);
			continue;
		}
		const key = keyFor(from, to, names);
		if (rules.has(key)) diagnostics.push(`重复例外 ${label} (${names.join(", ")})`);
		rules.set(key, { label, used: false });
	}
	const originals = new Map();
	for (const [file, name] of [[draft, "draftRank"], [ai + "tactical.js", "keepBasic"]]) {
		const original = program.getSourceFile(file)?.statements.find(node => ts.isFunctionDeclaration(node) && owns(node, name));
		if (original?.body) originals.set(bodyFingerprint(original.body), { file, name, original });
	}
	for (const file of program.getSourceFiles()) {
		const { fileName: from } = file;
		const readers = from === board ? boardReaders(file, checker) : null;
		const fail = (node, message) => {
			const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
			diagnostics.push(`apps/core/${from}:${line + 1}:${character + 1} ${message}`);
		};
		const deprecated = node => fail(node, `已废弃 ${retired.name}，请使用 ${retired.module} 的 ${retired.replacement}`);
		visit(file, node => {
			const [specifier, names] = dependency(node) ?? [];
			const to = specifier && localPath(from, specifier);
			if (to === retired.module && names.includes(retired.name)) deprecated(node);
			if (to && from.startsWith(ai) && (isSkillOrPatch(to) || (isResource(from) && !isResource(to)))) {
				const exemption = rules.get(keyFor(from, to, names));
				if (exemption && !isResource(from)) exemption.used = true;
				else fail(node, `禁止的依赖 ${from} → ${to}，请将公共查询放在资源层`);
			}
			if (from === retired.module && node.parent === file) {
				if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause) &&
					node.exportClause.elements.some(entry => owns(entry, retired.name))) deprecated(node);
				if (node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) &&
					(owns(node, retired.name) || (ts.isVariableStatement(node) &&
						node.declarationList.declarations.some(decl => owns(decl, retired.name))))) deprecated(node);
			}
			const member = property(node);
			if (member === retired.name && localPath(from, moduleObject(node.expression, checker) ?? "") === retired.module) deprecated(node);
			if (ts.isVariableDeclaration(node) && node.initializer && ts.isObjectBindingPattern(node.name) &&
				localPath(from, moduleObject(node.initializer, checker) ?? "") === retired.module &&
				node.name.elements.some(entry => (entry.propertyName ?? entry.name).text === retired.name)) deprecated(node);

			const onAttitudePath = readers && ancestor(node, child => readers.has(child));
			const explicitAttitude = member === "attitude" && ancestor(node, child =>
				(from === context && ts.isPropertyAssignment(child) && owns(child, "attitude")) ||
				(from === queries && ts.isFunctionDeclaration(child) && owns(child, "attitudeOf")));
			if ((isResource(from) || onAttitudePath) && (composite.has(member) || (member === "attitude" && !explicitAttitude))
				&& engineGetter(node.expression, from, checker)) {
				fail(node, `底层读取 ${member} 会反向进入综合评分，可能导致态度重入`);
			}
			if (!ts.isFunctionLike(node) || !node.body || !ts.isBlock(node.body) || node.body.statements.length < 2) return;
			const copy = originals.get(bodyFingerprint(node.body));
			if (copy && node !== copy.original) fail(node, `重复实现 ${copy.name}，请调用 ${copy.file}`);
		});
	}
	for (const { label, used } of rules.values()) if (!used) diagnostics.push(`失效例外 ${label}，请删除或重新登记当前调用`);
	return diagnostics;
}

const root = new URL("../../", import.meta.url);
const core = new URL("apps/core/", root);

export function readArchitectureSources() {
	const files = readdirSync(new URL(mode, core), { recursive: true })
		.filter(name => /\.[cm]?js$|\.ts$/.test(name)).map(name => mode + name.replaceAll("\\", "/"));
	files.push("card/guozhan.js");
	return new Map(files.sort().map(file => [file, readFileSync(new URL(file, core), "utf8")]));
}

export function checkArchitecture(sources) {
	return inspect(sources, exceptions, test => {
		try {
			return readFileSync(new URL(test, root), "utf8").trim().length > 0;
		} catch (error) {
			if (error.code !== "ENOENT") throw error;
			return false;
		}
	});
}
