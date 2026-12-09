// Walks the OLD code (an extracted copy of src/vs at the pin) with the TypeScript checker.
// Run by old-code.mjs in a child process (it needs about 2 GB): node --max-old-space-size=8192 scan-ts.mjs <root> <typescript.js> <out.json>
// Finds every command registration site, every registerConfiguration key and every localize call. Every site yields ids or a recorded problem.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const [, , root, tsPath, outPath] = process.argv;
const ts = createRequire(import.meta.url)(tsPath);
const rel = (f) => path.relative(root, f).split(path.sep).join('/');

// every non-test source file under src/vs
const files = [];
(function walk(d) {
	for (const e of fs.readdirSync(d, { withFileTypes: true })) {
		const p = path.join(d, e.name);
		if (e.isDirectory()) { if (e.name !== 'test' && e.name !== 'node_modules') walk(p); }
		else if (/\.ts$/.test(e.name) && !/\.d\.ts$|\.test\.ts$/.test(e.name)) files.push(p);
	}
})(path.join(root, 'src/vs'));

const SITE = /\b(registerAction2|registerEditorAction|registerCommand|registerCommandAndKeybindingRule|registerCommandAlias|registerConfigurations?)\b/;
const text = new Map(files.map(f => [f, fs.readFileSync(f, 'utf8')]));
const rootFiles = files.filter(f => SITE.test(text.get(f)));
const KLAWLY_DIR = /^src\/vs\/(platform|workbench\/services|workbench\/contrib)\/(claude\w*|agentsVoice|klawly)\/|^src\/vs\/workbench\/contrib\/chat\/browser\/speechToText\//;
const PREFIX = /^(claude\.|klawly\.|agentsVoice\.|agents\.)/;
const inKlawly = (f) => KLAWLY_DIR.test(rel(f));

const prog = ts.createProgram(rootFiles, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true, skipLibCheck: true, experimentalDecorators: true, types: [], allowImportingTsExtensions: true, noResolve: false });
const ck = prog.getTypeChecker();
const rootSet = new Set(rootFiles.map(f => path.resolve(f).toLowerCase()));

const where = (n) => { const sf = n.getSourceFile(); return rel(sf.fileName) + ':' + (sf.getLineAndCharacterOfPosition(n.getStart()).line + 1); };
const strOf = (n) => ts.isStringLiteralLike(n) ? n.text : undefined;
const unwrap = (e) => { while (e && (ts.isAsExpression(e) || ts.isParenthesizedExpression(e) || ts.isSatisfiesExpression?.(e) || ts.isNonNullExpression(e))) e = e.expression; return e; };
const symDecl = (e) => { let s = ts.isShorthandPropertyAssignment(e.parent) && e.parent.name === e ? ck.getShorthandAssignmentValueSymbol(e.parent) : ck.getSymbolAtLocation(e); if (s && s.flags & ts.SymbolFlags.Alias) s = ck.getAliasedSymbol(s); return s; };
// the string literals an expression can hold, from the checker's type; null when it is a plain string
const lits = (e) => { const t = ck.getTypeAtLocation(e); const parts = t.isUnion() ? t.types : [t]; return parts.every(p => p.isStringLiteral()) ? parts.map(p => p.value) : null; };

// call sites of a function, by the name of its declaration
function callsOf(fnDecl) {
	const name = fnDecl.name?.getText() ?? (ts.isVariableDeclaration(fnDecl.parent) ? fnDecl.parent.name.getText() : undefined);
	const out = [];
	if (!name) return out;
	for (const sf of prog.getSourceFiles()) {
		if (!rootSet.has(path.resolve(sf.fileName).toLowerCase()) || !new RegExp('\\b' + name + '\\b').test(sf.text)) continue;
		const v = (n) => {
			if (ts.isCallExpression(n) && n.expression.getText() === name) { const d = symDecl(n.expression)?.declarations?.[0]; if (d === fnDecl || d === fnDecl.parent) out.push(n); }
			ts.forEachChild(n, v);
		};
		v(sf);
	}
	return out;
}

// the string values an expression can take: literal types, a parameter (each call of its function), a for-of binding over a literal array
function values(e, depth = 0) {
	if (!e || depth > 6) return null;
	e = unwrap(e);
	const l = lits(e); if (l) return l;
	if (ts.isIdentifier(e)) {
		const d = symDecl(e)?.declarations?.[0];
		if (d && ts.isParameter(d)) {
			const fn = d.parent, i = fn.parameters.indexOf(d);
			const calls = callsOf(ts.isConstructorDeclaration(fn) ? fn.parent : fn);
			const out = []; for (const c of calls) { const v = values(c.arguments[i], depth + 1); if (!v) return null; out.push(...v); }
			return out.length ? out : null;
		}
		if (d && ts.isBindingElement(d)) {
			const pat = d.parent, decl = pat.parent, loop = decl?.parent?.parent;
			if (ts.isArrayBindingPattern(pat) && ts.isForOfStatement(loop)) {
				const it = unwrap(loop.expression), idx = pat.elements.indexOf(d);
				if (ts.isArrayLiteralExpression(it)) { const out = []; for (const row of it.elements) { const r = unwrap(row); const el = ts.isArrayLiteralExpression(r) ? r.elements[idx] : undefined; const v = el && values(el, depth + 1); if (!v) return null; out.push(...v); } return out; }
			}
		}
		if (d && ts.isVariableDeclaration(d) && d.initializer) return values(d.initializer, depth + 1);
	}
	if (ts.isPropertyAccessExpression(e)) { const d = symDecl(e)?.valueDeclaration; if (d && ts.isPropertyAssignment(d)) return values(d.initializer, depth + 1); }
	if (ts.isPropertyAccessExpression(e)) { const od = symDecl(e.expression)?.valueDeclaration; const init = od && ts.isVariableDeclaration(od) && od.initializer && unwrap(od.initializer); const p = init && ts.isObjectLiteralExpression(init) && init.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText() === e.name.text); if (p) return values(p.initializer, depth + 1); }
	if (ts.isTemplateExpression(e) || ts.isBinaryExpression(e)) return null;
	return null;
}

const idOfObject = (o) => { o = unwrap(o); if (!o || !ts.isObjectLiteralExpression(o)) return undefined; const p = o.properties.find(p => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && p.name.getText() === 'id'); return p && (ts.isPropertyAssignment(p) ? p.initializer : p.name); };
const classOf = (e) => { e = unwrap(e); if (ts.isClassExpression(e)) return e; if (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e)) return symDecl(e)?.declarations?.find(d => ts.isClassLike(d)); };
function superArg(cls, depth = 0) {
	if (!cls || depth > 4) return undefined;
	let out; const v = (n) => { if (!out && ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.SuperKeyword) { out = n.arguments[0]; return; } ts.forEachChild(n, v); };
	cls.members.filter(ts.isConstructorDeclaration).forEach(v);
	if (out) return out;
	const base = cls.heritageClauses?.find(h => h.token === ts.SyntaxKind.ExtendsKeyword)?.types[0]?.expression;
	return base ? superArg(classOf(base), depth + 1) : undefined;
}

const sites = [], problems = [], ids = new Map(), settings = new Map(), forms = {};
const upstreamUnresolved = [];
function record(form, node, expr) {
	const f = node.getSourceFile().fileName, w = where(node), mine = inKlawly(f);
	forms[form] = (forms[form] || 0) + 1;
	let v = null;
	if (expr) { const a = unwrap(expr); v = values(idOfObject(a) ?? a); }
	if (!v) { if (mine) problems.push(`${form} ${w}: ${expr ? expr.getText().slice(0, 70) : 'no id found'}`); else upstreamUnresolved.push({ form, where: w, text: expr ? expr.getText().slice(0, 120) : '' }); return; }
	for (const id of v) if (mine || PREFIX.test(id)) { sites.push({ form, where: w, id }); if (!ids.has(id)) ids.set(id, w); }
}

// settings: keys of the properties object of each registered configuration node
function keysOf(obj, mine, w, depth = 0) {
	obj = unwrap(obj);
	if (ts.isIdentifier(obj)) { const d = symDecl(obj)?.declarations?.[0]; if (d && ts.isVariableDeclaration(d) && d.initializer) return keysOf(d.initializer, mine, w, depth + 1); if (mine) problems.push(`setting node ${w}: ${obj.getText()}`); return; }
	if (ts.isArrayLiteralExpression(obj)) { obj.elements.forEach(e => keysOf(e, mine, w, depth + 1)); return; }
	if (!ts.isObjectLiteralExpression(obj)) { if (mine) problems.push(`setting node ${w}: ${obj.getText().slice(0, 60)}`); return; }
	const props = obj.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText() === 'properties');
	const addProps = (po) => {
		po = unwrap(po);
		if (ts.isIdentifier(po)) { const d = symDecl(po)?.declarations?.[0]; if (d && ts.isVariableDeclaration(d) && d.initializer) return addProps(d.initializer); if (mine) problems.push(`setting properties ${w}: ${po.getText()}`); return; }
		if (!ts.isObjectLiteralExpression(po)) { if (mine) problems.push(`setting properties ${w}: ${po.getText().slice(0, 60)}`); return; }
		for (const p of po.properties) {
			if (ts.isSpreadAssignment(p)) { addProps(p.expression); continue; }
			let ks = null;
			if (ts.isComputedPropertyName(p.name)) ks = values(p.name.expression); else ks = [p.name.text ?? p.name.getText().replace(/^['"]|['"]$/g, '')];
			if (!ks) { if (mine) problems.push(`setting key ${w}: ${p.name.getText()}`); continue; }
			for (const k of ks) if (mine || PREFIX.test(k)) settings.set(k, where(p));
		}
	};
	if (props) addProps(props.initializer);
	else if (!obj.properties.some(p => ts.isPropertyAssignment(p) && /^(id|title|order|type)$/.test(p.name.getText())) && mine) problems.push(`setting node without properties ${w}`);
}

for (const sf of prog.getSourceFiles()) {
	if (!rootSet.has(path.resolve(sf.fileName).toLowerCase())) continue;
	const mine = inKlawly(sf.fileName);
	const v = (n) => {
		if (ts.isCallExpression(n)) {
			const c = n.expression, name = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : '';
			const a = n.arguments[0];
			if (name === 'registerAction2' || name === 'registerEditorAction') { if (a) { const cls = classOf(a); record(name, n, cls ? superArg(cls) : undefined); } }
			else if (name === 'registerCommand' || name === 'registerCommandAndKeybindingRule' || name === 'registerCommandAlias') { if (a) record(name, n, a); }
			else if ((name === 'registerConfiguration' || name === 'registerConfigurations') && a && /ConfigurationRegistry|configurationRegistry|registry/i.test(c.getText())) keysOf(a, mine, where(n));
		}
		ts.forEachChild(n, v);
	};
	v(sf);
}

// localize and localize2 calls in Klawly-named files (the same file test as the inventory text lines)
const OWN = /(claude|agentsVoice|klawly)/i;
const strings = [];
for (const f of files) {
	const r = rel(f); if (!OWN.test(r) || /extensions\/copilot|agentHost\/node\/copilot/.test(r) || !/localize2?\(/.test(text.get(f))) continue;
	const sf = ts.createSourceFile(f, text.get(f), ts.ScriptTarget.ES2022, true);
	const lit = (e) => { if (!e) return ''; if (ts.isStringLiteralLike(e)) return e.text; if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken) return lit(e.left) + lit(e.right); return e.getText(); };
	const v = (n) => {
		if (ts.isCallExpression(n)) {
			const c = n.expression, name = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : '';
			if ((name === 'localize' || name === 'localize2') && n.arguments.length >= 2) {
				const k = n.arguments[0]; let key = ts.isStringLiteralLike(k) ? k.text : ts.isObjectLiteralExpression(k) ? lit(k.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText() === 'key')?.initializer) : k.getText();
				strings.push({ key, text: lit(n.arguments[1]), file: r, line: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1 });
			}
		}
		ts.forEachChild(n, v);
	};
	v(sf);
}

fs.writeFileSync(outPath, JSON.stringify({ ts: ts.version, files: files.length, rootFiles: rootFiles.length, programFiles: prog.getSourceFiles().length, forms, sites, ids: [...ids], problems, upstreamUnresolved, settings: [...settings], strings, rssMB: Math.round(process.memoryUsage().rss / 1e6) }));
