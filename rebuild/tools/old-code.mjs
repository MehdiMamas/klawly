// Reads the OLD code at the pin with git (no checkout): command ids with their constants resolved, and constant values.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
export const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 29, cwd: fileURLToPath(new URL('../../', import.meta.url)) }); } catch { return ''; } };
const OWN = ['src/vs/workbench/contrib/chat/browser/speechToText', 'src/vs/workbench/contrib/claude', 'src/vs/workbench/services/claude', 'src/vs/platform/claude', 'src/vs/workbench/contrib/claudeBackground', 'src/vs/workbench/contrib/agentsVoice', 'src/vs/workbench/contrib/klawly'];

// every `const NAME = <expr>;` in Klawly-owned folders (tests excluded); the first definition wins
export function constants(pin) {
	const out = {};
	const files = git('grep', '-lE', '^(export )?const [A-Z][A-Z0-9_]+', pin, '--', ...OWN, ':!*test*').split('\n').filter(Boolean).map(f => f.slice(pin.length + 1));
	for (const f of files) for (const m of git('show', `${pin}:${f}`).matchAll(/^(?:export )?const ([A-Z][A-Z0-9_]+)(?:: [^=\n]+)? = ([\s\S]*?);\s*$/gm)) if (!(m[1] in out)) out[m[1]] = m[2].trim();
	return out;
}

// command ids that are really registered: registerAction2 (inline class or a named class) and registerCommand, not tests
export function commands(pin, consts) {
	const files = git('grep', '-lE', 'registerAction2|registerCommand|registerEditorCommand', pin, '--', ...OWN, ':!*test*').split('\n').filter(Boolean).map(f => f.slice(pin.length + 1));
	const ids = new Map(), problems = [];
	const resolve = (t, f) => {
		t = t.trim();
		let m = t.match(/^'([^']+)'$/); if (m) return m[1];
		m = t.match(/^(?:[A-Za-z0-9_]+\.)?([A-Z][A-Z0-9_]+)$/); if (m && consts[m[1]]) return resolve(consts[m[1]], f);
		problems.push(`${f}: ${t}`); return null;
	};
	for (const f of files) {
		const s = git('show', `${pin}:${f}`);
		for (const m of s.matchAll(/(registerAction2\(\s*)?class\s*([A-Za-z0-9_]*)\s+extends\s+(?:Action2|EditorAction2)[\s\S]{0,1800}?\bid:\s*([^,\n]+),/g)) {
			const inline = !!m[1], cls = m[2];
			const registered = inline || (cls && new RegExp(String.raw`registerAction2\(\s*${cls}\s*\)`).test(s));
			if (!registered) continue;
			const id = resolve(m[3], f); if (id) ids.set(id, f);
		}
		for (const m of s.matchAll(/registerCommand\(\s*(?:\{\s*id:\s*)?([^,\n]+?)\s*[,\n]/g)) { const id = resolve(m[1], f); if (id) ids.set(id, f); }
	}
	return { ids, problems };
}
