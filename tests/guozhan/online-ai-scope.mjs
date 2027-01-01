import ts from "typescript";
import { readdirSync } from "node:fs";
import assert from "node:assert/strict";

const root = "apps/core/mode/guozhan";
const files = readdirSync(root, { recursive: true })
	.filter(f => f.endsWith(".js"))
	.map(f => root + "/" + f.replaceAll("\\", "/"));
const program = ts.createProgram(files, {
	allowJs: true,
	noLib: true,
	noResolve: false,
	target: ts.ScriptTarget.ESNext,
	module: ts.ModuleKind.ESNext,
});
const checker = program.getTypeChecker();
const fields = /^(ai\d*|ai[A-Z]\w*|processAI|junlingAI|junlingTargetAI|filter[A-Z]\w*|select[A-Z]\w*)$/;
const globals = new Set("lib get game ui ai _status".split(" "));
const standard = new Set(
	"Object Array Math String Boolean Number Set Map JSON undefined Infinity NaN console window globalThis document Date parseInt Promise RegExp Error Symbol isNaN parseFloat ArrayBuffer setTimeout clearTimeout structuredClone Intl Reflect isFinite".split(
		" "
	)
);
const errors = [];
export const callbacks = [];
const key = n => n.name?.text ?? n.text;
const decl = n => checker.getSymbolAtLocation(n)?.declarations?.[0];
function visit(n, fn) {
	fn(n);
	ts.forEachChild(n, child => {
		visit(child, fn);
	});
}

// get.funcInfoOL 只传函数源码。嵌套函数仍能访问本次调用的形参和局部变量。
function captures(fn) {
	const names = new Set();
	visit(fn, node => {
		if (!ts.isIdentifier(node)) return;
		const parent = node.parent;
		if (
			(ts.isDeclarationName(node) && !ts.isShorthandPropertyAssignment(parent)) ||
			(ts.isPropertyAccessExpression(parent) && parent.name === node) ||
			(ts.isBindingElement(parent) && parent.propertyName === node) ||
			(ts.isPropertyAssignment(parent) && parent.name === node) ||
			ts.isPartOfTypeNode(node)
		)
			return;
		const symbol = ts.isShorthandPropertyAssignment(parent)
			? checker.getShorthandAssignmentValueSymbol(parent)
			: checker.getSymbolAtLocation(node);
		const binding = symbol?.declarations?.[0];
		if (binding && binding.getSourceFile() === fn.getSourceFile() && binding.pos >= fn.pos && binding.end <= fn.end) return;
		if (
			globals.has(node.text) &&
			(!binding || (ts.isImportSpecifier(binding) && binding.parent.parent.parent.moduleSpecifier.text === "noname"))
		)
			return;
		if (!binding && (standard.has(node.text) || (node.text === "arguments" && !ts.isArrowFunction(fn)))) return;
		names.add(node.text);
	});
	return [...names];
}

function check(site, expr, field, seen = new Set()) {
	if (!expr || seen.has(expr)) return;
	seen.add(expr);
	const sf = site.getSourceFile();
	const at = sf.fileName + ":" + (sf.getLineAndCharacterOfPosition(site.getStart()).line + 1);
	if (ts.isParenthesizedExpression(expr)) return check(site, expr.expression, field, seen);
	if (ts.isConditionalExpression(expr)) {
		check(site, expr.whenTrue, field, seen);
		check(site, expr.whenFalse, field, seen);
		return;
	}
	if (
		ts.isBinaryExpression(expr) &&
		[ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(
			expr.operatorToken.kind
		)
	) {
		check(site, expr.left, field, seen);
		check(site, expr.right, field, seen);
		return;
	}
	if (ts.isIdentifier(expr)) {
		const d = decl(expr);
		// 不臣的两个选择辅助函数在下方按实参检查。
		if (
			d &&
			ts.isParameter(d) &&
			expr.text === "score" &&
			["pick", "select"].includes(key(d.parent)) &&
			/buchen(Xia|Zhong)\.js$/.test(sf.fileName)
		)
			return;
		if (d && ts.isFunctionDeclaration(d)) return check(site, d, field, seen);
		if (d && ts.isImportSpecifier(d)) {
			const fn = checker.getAliasedSymbol(checker.getSymbolAtLocation(expr)).declarations?.[0];
			if (fn) return check(site, fn.initializer ?? fn, field, seen);
		}
		if (d?.initializer) return check(site, d.initializer, field, seen);
	}
	if (ts.isPropertyAccessExpression(expr)) {
		const fn = decl(expr.name);
		if (fn && ts.isFunctionDeclaration(fn)) return check(site, fn, field, seen);
	}
	if (ts.isFunctionLike(expr)) {
		const refs = captures(expr);
		// 本地选将对话框以及明置的离线分支不会经过 GameEvent.send。
		if (
			field === "filterButton" &&
			at.includes("/patch/content.js:") &&
			expr.name?.text === "filterButton" &&
			site.getText().startsWith("next.set(") &&
			refs.join() === "canReserveOtherSeats"
		)
			return;
		if (at.includes("/rest.js:") && refs.includes("decide") && refs.every(name => ["decide", "preferred", "player"].includes(name))) {
			for (let n = site; n; n = n.parent)
				if (
					ts.isIfStatement(n) &&
					n.elseStatement &&
					n.elseStatement.pos <= site.pos &&
					n.expression.getText() === "player.isOnline()"
				)
					return;
		}
		callbacks.push({ at, field, source: expr.getText() });
		if (refs.length) errors.push(at + " " + field + " 引用 " + refs.join(", "));
		return;
	}
	if (!/^(ai\d*|processAI|junlingAI|junlingTargetAI)$/.test(field)) return;
	// 军令控制的 event.ai 在 chooseJunlingControl 入口或默认赋值处检查。
	if (/^event\.(ai|junlingAI|junlingTargetAI)$/.test(expr.getText()) && sf.fileName.endsWith("/patch/content.js")) return;
	if (ts.isPropertyAccessExpression(expr) && /^(get|lib\.filter|ai)\./.test(expr.getText())) return;
	if (expr.getText() === "lib.skill.gz_guanxing.arrange") {
		const skill = site.getSourceFile().statements.find(ts.isExportAssignment);
		const definition = skill?.expression.properties?.find(p => key(p) === "gz_guanxing");
		const method = definition?.initializer.properties.find(p => key(p) === "arrange");
		if (method) return check(site, method, field, seen);
	}
	errors.push(at + " " + field + " 需追踪回调来源 " + expr.getText().slice(0, 70));
}

function options(site, obj) {
	for (const prop of obj.properties) {
		const field = key(prop);
		if (fields.test(field)) check(site, ts.isShorthandPropertyAssignment(prop) ? prop.name : (prop.initializer ?? prop), field);
	}
}
function scan(node) {
	const file = node.getSourceFile().fileName;
	if (
		ts.isBinaryExpression(node) &&
		node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
		node.left.getText() === "event.ai" &&
		file.endsWith("/patch/content.js")
	)
		check(node, node.right, "ai");
	if (!ts.isCallExpression(node)) return;
	const call = key(node.expression),
		args = node.arguments;
	if (call === "set") {
		const [k, v] = args;
		if (k && ts.isStringLiteral(k) && fields.test(k.text)) check(node, v, k.text);
		else if (k && ts.isObjectLiteralExpression(k)) options(node, k);
		return;
	}
	if (ts.isIdentifier(node.expression) && /buchen(Xia|Zhong)\.js$/.test(file)) {
		if (call === "pick") check(node, args[4], "ai");
		if (call === "select" && file.endsWith("Zhong.js")) check(node, args[3], "ai");
	}
	if (!/^(choose|gainPlayerCard|discardPlayerCard|moveCard|discoverCard|drawRecover)/.test(call ?? "")) return;
	for (const arg of args) {
		const value = ts.isIdentifier(arg) ? (decl(arg)?.initializer ?? decl(arg) ?? arg) : arg;
		if (ts.isObjectLiteralExpression(value)) options(node, value);
		else if (ts.isFunctionLike(value)) check(node, value, "参数");
	}
}
for (const sf of program.getSourceFiles()) if (sf.fileName.includes(root + "/")) visit(sf, scan);
assert.ok(callbacks.length >= 539, "选择回调扫描范围异常 " + callbacks.length);
assert.deepEqual(errors, []);
console.log("国战联机选择回调作用域检查通过", callbacks.length);
