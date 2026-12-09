// Reads the OLD code at the pin with git (no checkout): command ids with their constants resolved, and constant values.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
export const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 29, cwd: fileURLToPath(new URL('../../', import.meta.url)) }); } catch { return ''; } };
const OWN = ['src/vs/workbench/contrib/chat/browser/speechToText', 'src/vs/workbench/contrib/claude', 'src/vs/workbench/services/claude', 'src/vs/platform/claude', 'src/vs/workbench/contrib/claudeBackground', 'src/vs/workbench/contrib/agentsVoice', 'src/vs/workbench/contrib/klawly'];

// every `const NAME = <expr>;` in Klawly-owned folders (tests excluded); the first definition wins
export function constants(pin) {
	const out = {};
	const files = git('grep', '-lE', '^(export )?const [A-Z][A-Z0-9_]+', pin, '--', ...OWN, ':!*test*').split('\n').filter(Boolean).map(f => f.slice(pin.length + 1));
	for (const f of files) for (const m of git('show', `${pin}:${f}`).matchAll(/^(?:export )?const ([A-Z][A-Z0-9_]+)(?:: [^=\n]+)? = ([\s\S]*?);\s*$/gm)) if (!(m[1] in out)) out[m[1]] = m[2].trim();
	return out;
}

// The old code is read with the TypeScript checker (classic API, @typescript/typescript6 as the repo pins it) from a git-archive copy of src/vs in a temp folder, never a checkout.
// scan-ts.mjs does the walk in a child process (about 3 GB). Every registration site yields an id or a recorded problem; generation fails on any problem.
export function scan(pin) {
	const tmp = os.tmpdir();
	const tsPath = path.join(tmp, 'klawly-rebuild-ts', 'node_modules', '@typescript', 'typescript6', 'lib', 'typescript.js');
	if (!fs.existsSync(tsPath)) throw new Error('@typescript/typescript6 is missing. Install it OUTSIDE the repo: mkdir ' + path.dirname(path.dirname(path.dirname(path.dirname(tsPath)))) + ' && cd there && npm i @typescript/typescript6@^6.0.2 (the repo pins typescript as npm:@typescript/typescript6; the global 7.x has no createProgram)');
	const root = path.join(tmp, 'klawly-rebuild-' + pin.slice(0, 10));
	if (!fs.existsSync(path.join(root, 'src', 'vs', 'amdX.ts'))) {
		fs.mkdirSync(root, { recursive: true });
		const tar = path.join(root, 'src.tar');
		execFileSync('git', ['archive', '--format=tar', '-o', tar, pin, 'src/vs'], { cwd: fileURLToPath(new URL('../../', import.meta.url)) });
		execFileSync('tar', ['-xf', tar, '-C', root]);
		fs.rmSync(tar);
	}
	const out = path.join(root, 'scan.json');
	execFileSync(process.execPath, ['--max-old-space-size=8192', fileURLToPath(new URL('./scan-ts.mjs', import.meta.url)), root, tsPath, out], { stdio: 'inherit', timeout: 600000 });
	const r = JSON.parse(fs.readFileSync(out, 'utf8'));
	return { ...r, path: out, ids: new Map(r.ids), settings: new Map(r.settings) };
}
