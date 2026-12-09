// Static counts for rebuild/scorecard.md, measured on the old code at the pin (rebuild/trace.json), never on main HEAD.
// Usage: node rebuild/tools/scorecard-count.mjs        (needs git, node, and sh + tar on PATH; reads the pin with git archive, no checkout)
// Source size by language is counted separately with `npx cloc` (commands are in scorecard.md); this script counts the rest.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PIN = JSON.parse(readFileSync(new URL('../trace.json', import.meta.url), 'utf8')).spec.commit.slice(0, 10);
const CORE = ['src/vs/platform/claude', 'src/vs/workbench/services/claude', 'src/vs/workbench/contrib/claude', 'src/vs/workbench/contrib/claudeBackground', 'src/vs/workbench/contrib/agentsVoice'];
const OTHER = ['extensions/theme-klawly', 'build/klawly', 'resources/klawly', 'plugins', '.github/workflows'];
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });

const dir = mkdtempSync(join(tmpdir(), 'klawly-scorecard-'));
let out;
try {
execFileSync('sh', ['-c', `git archive ${PIN} ${CORE.join(' ')} ${OTHER.join(' ')} build/lib/test/klawlyDictation.test.ts build/lib/test/klawlyPackage.test.ts | tar -x -C "${dir}"`]);
const walk = (d) => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const rel = (p) => p.slice(dir.length + 1).split('\\').join('/');
const all = [...CORE, ...OTHER, 'build/lib/test'].flatMap(d => { try { return walk(join(dir, d)); } catch { return []; } }).map(rel);
const text = (f) => readFileSync(join(dir, f), 'utf8');
const lines = (f) => text(f).split('\n').length - (text(f).endsWith('\n') ? 1 : 0);
const isTest = (f) => /\.ts$/.test(f) && (/\.test\.ts$/.test(f) || /\/test\//.test(f));

// Test files, cases, and how far each test file reaches. Order of the rules matters: the first match wins.
const tests = all.filter(f => /\.test\.ts$/.test(f));
const cases = (s) => (s.match(/^\s*(test|it)(\.skip|\.only)?\(/gm) ?? []).length;
const proc = /from ['"](node:)?child_process['"]|\b(spawn|execFile|execFileSync|execSync|fork)\(/;
const net = /\bfetch\(|https?\.(request|get|createServer)|createServer\(|net\.(connect|createServer)|new WebSocket/;
const fsio = /from ['"](node:)?fs(\/promises)?['"]|\bmkdtemp|tmpdir\(\)/;
const fakeproc = /fake(Spawn|Process|Cli|Claude)|FakeCli|fakeClaude|FakeChild|mockSpawn|stubSpawn/i;
const tiers = { 'real child processes (git, node)': [0, 0], 'real loopback network': [0, 0], 'real temp files only': [0, 0], 'no process, network or file access (fakes and pure logic)': [0, 0] };
for (const f of tests) {
	const s = text(f), n = cases(s);
	const t = proc.test(s) && !fakeproc.test(s) ? 'real child processes (git, node)' : net.test(s) ? 'real loopback network' : fsio.test(s) ? 'real temp files only' : 'no process, network or file access (fakes and pure logic)';
	tiers[t][0]++; tiers[t][1] += n;
}
// A test that reaches a real external service: a fetch to a non-loopback host, or a real `claude` spawn.
// Skips: this.skip() at run time (conditional) and test.skip( (static). A live-CLI test is one that builds a real createClaudeCliQuery.
const conditionalSkips = tests.flatMap(f => (text(f).match(/this\.skip\(\)/g) ?? []).map(() => f));
const staticSkips = tests.reduce((n, f) => n + (text(f).match(/^\s*(test|it|suite)\.skip\(/gm) ?? []).length, 0);
const liveCli = tests.filter(f => /createClaudeCliQuery/.test(text(f)) && /this\.skip\(\)/.test(text(f)));
const external = tests.filter(f => /spawn\(\s*['"`]claude['"`]/.test(text(f)) || /fetch\(\s*['"`]https?:\/\/(?!127\.0\.0\.1|localhost)/.test(text(f)));

// Production TypeScript size and files over 800 lines (the plan's limit).
const prod = all.filter(f => CORE.some(c => f.startsWith(c + '/')) && f.endsWith('.ts') && !isTest(f));
const big = prod.map(f => [lines(f), f]).sort((a, b) => b[0] - a[0]);

// Upstream files edited: every path UPSTREAM.md names that exists at the pin and is not Klawly-owned.
const tree = git('ls-tree', '-r', '--name-only', PIN).split('\n').filter(Boolean);
const own = /^(src\/vs\/platform\/claude|src\/vs\/workbench\/services\/claude|src\/vs\/workbench\/contrib\/(claude|claudeBackground|agentsVoice)|extensions\/theme-klawly|build\/klawly|resources\/klawly|plugins|design|docs|rebuild)\//;
const named = [...git('show', `${PIN}:UPSTREAM.md`).matchAll(/`([^`\s]+)`/g)].map(m => m[1]).filter(p => p.includes('/') || /\.(json|md|js|ts|mjs)$/.test(p));
const treeSet = new Set(tree);
const edited = new Set(), dirs = new Set(), missing = [];
for (const p of named) {
	if (own.test(p + '/') || own.test(p)) continue;
	if (treeSet.has(p)) edited.add(p);
	else if (tree.some(f => f.startsWith(p.replace(/\/$/, '') + '/'))) dirs.add(p);
	else missing.push(p);
}

out = JSON.stringify({
	pin: PIN,
	testFiles: tests.length, testCases: tests.reduce((n, f) => n + cases(text(f)), 0),
	testHelperAndFixtureFiles: all.filter(f => isTest(f) && !/\.test\.ts$/.test(f)).length,
	tiers, reachExternalService: external, staticSkips, conditionalSkips, optInLiveCliTests: liveCli,
	prodTsFiles: prod.length, prodTsLines: big.reduce((n, b) => n + b[0], 0),
	over800: big.filter(b => b[0] > 800).length, over1500: big.filter(b => b[0] > 1500).length, largest: big.slice(0, 8),
	upstreamFilesNamedInUPSTREAM: edited.size, upstreamFolderEntries: dirs.size, upstreamEntriesNotAtPin: missing.length,
}, null, 1);
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log(out);
