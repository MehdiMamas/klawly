// Generates rebuild/{inventory.json,inventory.md,requirements.md,fixed-classes.md,fix-on-purpose.md,trace.json}.
// Reads the OLD code at the pin with git (no checkout) and the text dumps under rebuild/source (see source/README.md).
// Usage: node rebuild/tools/gen.mjs        Fails when an inventory line matches no rule in rules.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { PIN, steps, reqs, classes, fixes, delta } from './areas.mjs';
import { rules } from './rules.mjs';
import { git, constants, scan } from './old-code.mjs';
const SRC = new URL('../source/', import.meta.url), OUT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, SRC), 'utf8').split(String.fromCharCode(13)).join('');
const problems = [];

const R = reqs.map(([id, cls, step, frame, given, when, then, check], ) => ({ id, class: cls, given, when, then, frame, step, check }));
const ids = new Set(R.map(r => r.id));
const inv = [];
const add = (kind, name, rs, extra = {}) => {
  const list = [...new Set((Array.isArray(rs) ? rs : rs.split(/[ ,]+/)).filter(Boolean))];
  for (const r of list) if (!ids.has(r)) problems.push(`${name}: unknown requirement ${r}`);
  const { key, ...rest } = extra, id = kind + ':' + (key ?? (name.indexOf(' (') > 0 ? name.slice(0, name.indexOf(' (')) : name).slice(0, 90));
  if (inv.some(i => i.id === id)) problems.push('duplicate inventory id ' + id);
  inv.push({ id, kind, name, requirements: list, ...rest });
};
const ruled = (kind, key, label = key, extra = []) => {
  const hit = rules[kind].find(([re]) => re.test(key));
  if (!hit) { problems.push(`no ${kind} rule for ${key}`); return; }
  add(kind, label, [...hit[1].split(' '), ...extra]);
};

// constants resolved to the values the old app uses (types that name a constant)
const C = constants(PIN);
const val = (name) => { const e = (C[name] ?? '').replace(/\s+as const\s*$/, '').replace(/(\d)_(\d)/g, '$1$2'); try { return Function('"use strict";return (' + e + ')')(); } catch { return undefined; } };
const resolveType = (t, key) => t
  .replace(/\[\.\.\.([A-Z][A-Z0-9_]+)\]/g, (m, n) => (val(n) ? JSON.stringify(val(n)) : (problems.push(`${key}: ${n}`), m)))
  .replace(/\b([A-Z][A-Z0-9_]+)\.(min|max)\b/g, (m, n, k) => (val(n)?.[k] ?? (problems.push(`${key}: ${m}`), m)))
  .replace(/\b([A-Z][A-Z0-9_]{3,})\b/g, (m, n) => (val(n) !== undefined ? String(val(n)) : (problems.push(`${key}: ${m}`), m)));

// settings (169 in the canvas settings frame; the two migration keys come from claudeSettingsMigration.ts)
const set = read('arch-settings.txt').split('\n').map(l => l.split(' | ')).filter(c => c.length >= 5 && /^[a-zA-Z]+(\.[A-Za-z]+)+$/.test(c[0]));
for (const c of set) {
  const dflt = c[1].replace(/\s*\(CLAUDE_[A-Z_]+, [^)]*\)/, '');
  ruled('setting', c[0], `${c[0]} (default ${dflt}, ${resolveType(c[2], c[0])}, ${c[3]})`, ['R32']);
}
for (const k of [['claude.composer.longPasteCharacters', 'old key of claude.composer.longPasteChipChars, read once by the migration (claudeSettingsMigration.ts:24)'], ['claude.keybindings.cursorLike', 'old keybindings preset key, read once by the migration (claudeSettingsMigration.ts:28)']])
  ruled('setting', 'migrated old key ' + k[0], `${k[0]} (${k[1]})`, ['R32']);

// screens (420)
for (const s of read('screens.txt').split('\n').filter(Boolean)) ruled('screen', s.replace(/^app-light-/, '').replace(/^app-/, ''), s, s.startsWith('app-light-') ? ['R2'] : ['R2']);

// commands: every registration site of the old code, read with the TypeScript checker (old-code.mjs, scan-ts.mjs)
const cm = scan(PIN);
for (const p of cm.problems) problems.push('scan: ' + p);
console.log('upstream sites with an id that could not be resolved (not kept, listed in ' + cm.path + '): ' + cm.upstreamUnresolved.length);
const upstreamEdited = new Set([...git('show', PIN + ':UPSTREAM.md').matchAll(/`([^`\s]+[.]ts)`/g)].map(m => m[1]));
// Checked by hand at the pin: these 4 sites pass an id through (the extension host command API, 3 lines, and user-defined chat modes), so the id is not Klawly's.
const PLUMBING = new Set(['src/vs/workbench/api/common/extHost.api.impl.ts:382', 'src/vs/workbench/api/common/extHost.api.impl.ts:385', 'src/vs/workbench/api/common/extHost.api.impl.ts:405', 'src/vs/workbench/contrib/chat/browser/chat.shared.contribution.ts:3183']);
for (const u of cm.upstreamUnresolved.filter(u => !PLUMBING.has(u.where))) if (/['"`](claude|klawly|agentsVoice|agents)[.]|CLAUDE_|KLAWLY_/.test(u.text) || upstreamEdited.has(u.where.replace(/:[0-9]+$/, ''))) problems.push('upstream site looks like ours: ' + u.where + ' ' + u.text);
console.log(`scan: TypeScript ${cm.ts}, ${cm.files} files, ${cm.programFiles} in program, sites ${JSON.stringify(cm.forms)}, kept sites ${cm.sites.length}, command ids ${cm.ids.size}, settings ${cm.settings.size}, localized strings ${cm.strings.length}, problems ${cm.problems.length}, peak ${cm.rssMB} MB`);
for (const id of [...cm.ids.keys()].sort()) ruled('control', id, 'command ' + id);
// ids that earlier reviews found missing must be present
for (const id of read('../tools/known-misses.txt').split(String.fromCharCode(10)).map(l => l.trim()).filter(l => l && !l.startsWith('#'))) if (!cm.ids.has(id)) problems.push('known miss is absent: ' + id);
// settings both ways: registered keys (AST) against the settings dump
const dump = new Set(set.map(c => c[0]));
for (const k of cm.settings.keys()) if (!dump.has(k)) problems.push('setting registered in code but not in arch-settings.txt: ' + k);
for (const k of dump) if (!cm.settings.has(k)) problems.push('setting in arch-settings.txt but not registered in code: ' + k);

// text: one line per source file with localized strings in Klawly-owned folders
const own = /(claude|agentsVoice|klawly)/i;
const byFile = new Map();
for (const x of cm.strings) byFile.set(x.file, (byFile.get(x.file) ?? 0) + 1);
const loc = [...byFile].filter(([p]) => !/\/test\/|\.test\.ts$/.test(p));
if (loc.length < 250) problems.push('text lines: only ' + loc.length);
for (const [p, n] of loc) ruled('text', p, `${p} (${n} localized strings)`);

// routes
const ch = git('grep', '-ohE', 'registerChannel[(](CLAUDE|KLAWLY)_[A-Z_]+', PIN, '--', 'src/vs/code/electron-utility/sharedProcess/sharedProcessMain.ts').split('\n').filter(Boolean).map(l => l.split('(')[1]);
const chRule = { RUNTIME: 'R4', WORKTREE: 'R49', MACHINE_SESSION: 'R50', PLUGIN: 'R36', REMOTE_FILES: 'R51', FEEDBACK: 'R39 R60', SYNC: 'R40', CHECK_INVESTIGATOR: 'R24', GITHUB_API: 'R24 R37', OS_SCHEDULE: 'R29' };
for (const c of ch) { const k = c.replace(/^(CLAUDE|KLAWLY)_|_CHANNEL$/g, ''); if (!chRule[k]) problems.push('no channel rule for ' + c); else add('route', 'shared-process channel ' + c, chRule[k]); }
add('route', 'POST /mcp/{token}/klawly_permission (127.0.0.1)', 'R8 R10');
add('route', 'POST /hook/{token}/{event} (127.0.0.1)', 'R38 R10');
for (const r of ['klawly://agent/new', 'klawly://agent/open', 'klawly://agent/import']) add('route', r, 'R33');
for (const r of ['POST klawly-feedback.vercel.app/api/feedback', 'GET klawly-feedback.vercel.app/api/feedback/status']) add('route', r, 'R39 R60');
add('route', 'alpha update feed (relay)', 'R39 R78');
for (const r of ['POST github.com/login/device/code and /login/oauth/access_token', 'GET api.github.com/user and repos/<login>/<repo>/git/...']) add('route', r, 'R40 R37');
for (const r of ['klawly review [status]', 'klawly automations run', 'klawly chat (--worktree, --resume)', '--agents-layout', '--background-start']) add('route', 'CLI ' + r, 'R34');
const tools = JSON.parse(read('features.json')).tools, feats = JSON.parse(read('features.json')).features;
tools.forEach(t => add('route', `MCP tool ${t.tool}: ${t.arguments}`.slice(0, 200), t.id, { key: 'MCP tool ' + t.tool }));
// features (one line each: the service that backs it)
feats.forEach(f => add('control', `feature ${f.key}: ${f.title}`, f.id, { key: 'feature ' + f.key }));

// jobs
for (const j of ['minute tick', 'GitHub poll every 3 min', 'lease 60 s with heartbeat 20 s', 'catch-up for a gap over 5 min']) add('job', j, 'R28');
for (const j of ['OS schedule (launchd, Task Scheduler, systemd)', 'run-at-login item']) add('job', j, 'R29');
add('job', 'turn silence watchdog: kills the turn after 10 minutes without output', 'R6');
add('job', 'Klawly Sync every 5 min and 3 s after a change', 'R40');
add('job', 'plan usage poll every 5 min while focused', 'R31');
add('job', 'plugin catalog cache 5 min', 'R36');
add('job', 'feedback auto-send retries 5 min, 30 min, hourly', 'R39');
add('job', 'CI wait poll every 30 s', 'R24');
add('job', 'chat search index save debounced 1 s', 'R19');
add('job', 'update check 30 s after start (macOS, signed builds)', 'R78');
add('job', 'tend poll (default 90 s)', 'R75');
add('job', 'worktree cleanup after claude.worktrees.cleanupAfterDays', 'R49');

// data stores
add('data', 'agent-sessions/<id>/events.jsonl, session.json, reviews.json', 'R19 R46');
add('data', 'agent database schemaVersion 2 (SessionIndexRecord)', 'R19 R46');
add('data', 'checkpoints/<id>.json and checkpoint-objects blobs', 'R20 R46');
add('data', 'agent-sessions/search-index.json', 'R19');
add('data', 'automations.json', 'R28 R46');
add('data', 'permission grants (session and workspace)', 'R9 R46');
add('data', 'klawly-sync local root ~/.klawly/claude with .syncbase and conflict files', 'R40');
add('data', 'plugin catalog cache with etag', 'R36');
add('data', 'worktrees under <userData>/worktrees and <repo>/.worktrees', 'R49');
add('data', 'compare history (last 50) and goal-loop state', 'R53 R54');

// permissions, signing
add('permission', 'permission modes (incl. Allow Everything, Auto)', 'R9 R13');
add('permission', 'session and workspace grants', 'R9');
add('permission', 'secret guard dialog (Send Anyway, Remove Secrets, Cancel)', 'R11');
add('permission', 'loopback token', 'R10');
add('permission', 'managed-settings policy file', 'R69');
for (const s of ['macOS Developer ID plus notary profile', 'macOS ad-hoc fallback', 'Windows unsigned (no Authenticode)', 'Linux tar.gz unsigned']) add('signing', s, 'R41');

// scripts, ci, plugin and theme files
const scriptRule = [[/check-package|generate-icons|electron-icons|guide-bundle|bundled-dictation|sourcemaps|check-icons|check-licenses/, 'R44'], [/sign-darwin/, 'R41'], [/check-release-notes/, 'R42'], [/worktree-setup/, 'R49'], [/bench-|auto-status-shots|redesign-shots|sample-mcp|test-tier|batch-check|integration-queue/, 'R47'], [/check-names|check-held|contrast|design-|merge-design-sync/, 'R43 R79']];
for (const f of git('ls-tree', '-r', '--name-only', PIN, 'build/klawly').split('\n').filter(f => f && !f.includes('/test/'))) {
  const h = scriptRule.find(([re]) => re.test(f)); if (!h) { problems.push('no script rule ' + f); continue; } add('script', f, h[1]);
}
const ciRule = [[/package/, 'R41 R42'], [/heavy-tests|capture/, 'R47'], [/ci|codeql|dependency|scorecard|ripple/, 'R43']];
for (const f of git('ls-tree', '--name-only', PIN, '.github/workflows/').split('\n').filter(Boolean)) { const h = ciRule.find(([re]) => re.test(f)); if (!h) { problems.push('no ci rule ' + f); continue; } add('ci', f, h[1]); }
for (const f of git('ls-tree', '-r', '--name-only', PIN, 'plugins/klawly', 'extensions/theme-klawly').split('\n').filter(Boolean)) {
  if (/themes\//.test(f)) add('data', f, 'R2'); else if (/^plugins/.test(f)) add('script', f, 'R36'); else add('script', f, 'R2 R44');
}
add('script', 'UPSTREAM.md and the list of upstream files Klawly edits', 'R48');
add('script', 'src/vs/{platform,workbench/services}/claude and workbench/contrib/{claude,claudeBackground,klawly} folder layout', 'R1');
add('script', 'files over 800 lines in Klawly folders (claudeAgentService.ts has 3,625)', 'R80');
add('script', 'rule and lint set in docs/rules and npm run precommit', 'R79 R43');
add('script', 'unit and integration tests under test/ folders of the Klawly folders', 'R47');
add('script', 'log files and error reports of the app (claudeDiagnosticsExport, debug.retainRawEvents)', 'R45');
add('script', 'process ownership: CLI child processes live in the window or shared process that spawned them', 'R27');

// seen: pending (needs running app); the gate stays open for these
const seen = [[`live CommandsRegistry and ConfigurationRegistry dump of the old app equals this inventory (${cm.ids.size} commands, ${cm.settings.size} settings)`, 'R1 R32'], ['Automations list screen', 'R28'], ['Automation Editor screen', 'R28'], ['every runtime state of the setup card on a real signed-out machine', 'R3 R12'], ['Windows and Linux process ownership of a closed window', 'R27'], ['macOS package size and Squirrel update on a real Mac', 'R44 R78'], ['crash card after a real CLI death', 'R7'], ['idle memory and start-to-composer time (frozen baseline, phase 5)', 'R47']];
for (const [s, r] of seen) add('seen', `seen: pending (needs running app): ${s}`, r, { key: s.slice(0, 90) });

// unresolved constant names in requirement text (real external names are allowed)
const EXTERNAL = new Set(['CLAUDE_CONFIG_DIR', 'GH_PROMPT_DISABLED', 'CLAUDE_PROJECT_DIR', 'CHANGES_REQUESTED']);
for (const r of R) for (const k of ['given', 'when', 'then', 'check']) for (const t of r[k].match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g) ?? []) if (!EXTERNAL.has(t)) problems.push(`${r.id} ${k}: unresolved constant ${t}`);

// every requirement is reached by a line, or says why not
const reached = new Set(inv.flatMap(i => i.requirements));
for (const r of R) if (!reached.has(r.id) && !r.reason) problems.push(`${r.id} is reached by no inventory line`);
// frames must exist
const frames = new Set(read('frames.txt').split('\n').filter(Boolean)), screens = new Set(read('screens.txt').split('\n').filter(Boolean));
for (const r of R) if (!frames.has(r.frame) && !(r.frame.startsWith('screens/') && screens.has(r.frame.slice(8)))) problems.push(`${r.id}: frame ${r.frame} is not in source/frames.txt`);
if (problems.length) { console.error(`${problems.length} problems:\n` + problems.slice(0, 60).join('\n')); process.exit(1); }

const trace = { spec: { commit: PIN, canvas: 'klawly/v7 plus v8 wip rounds 6 to 8', delta }, steps, requirements: R, inventory: inv, classes, fixes: fixes.map(([id, old, now, source, step, requirement]) => ({ id, old, now, source, step, requirement })) };
const w = (f, s) => writeFileSync(new URL(f, OUT), s);
w('strings.json', JSON.stringify({ commit: PIN, strings: cm.strings.map(({ key, text, file }) => ({ key, text, file })) }, null, 1) + String.fromCharCode(10));
w('trace.json', JSON.stringify(trace, null, 1) + '\n');
w('inventory.json', JSON.stringify({ commit: PIN, lines: inv }, null, 1) + '\n');
const kinds = {}; for (const i of inv) kinds[i.kind] = (kinds[i.kind] || 0) + 1;
const pending = inv.filter(i => i.name.startsWith('seen: pending')).length;
w('inventory.md', `# Inventory at ${PIN.slice(0, 10)}\n\nGenerated by tools/gen.mjs from the old code at the pin (git, no checkout) and rebuild/source. inventory.json holds every line. ${inv.length} lines.\n\n| kind | lines |\n|---|---|\n${Object.entries(kinds).map(([k, n]) => `| ${k} | ${n} |`).join('\n')}\n\nGranularity: settings, screens, commands, channels, routes, jobs, data stores, scripts and workflows are one line each. Text is one line per source file with localized strings (the strings are in the canvas architecture lit frames). Every line maps through an explicit rule in tools/rules.mjs; a line with no rule stops the generator.\n\n${pending} lines are marked seen: pending (needs running app). The phase 3 gate stays open for them until the old app has been run and each is seen; the checker fails on them on purpose.\n\n| id | kind | name | requirements |\n|---|---|---|---|\n${inv.map(i => `| ${i.id} | ${i.kind} | ${i.name.replace(/\|/g, '/')} | ${i.requirements.join(', ')} |`).join('\n')}\n`);
w('requirements.md', `# Requirements at ${PIN.slice(0, 10)}\n\nEach is given / when / then, with class, canvas frame, build step and check. The check text says what the test-writer role must write in phase 4; no check exists yet.\n\n${steps.map(s => `## ${s.id} ${s.title}\n\n${R.filter(r => r.step === s.id).map(r => `### ${r.id} (${r.class})\n- Given: ${r.given}\n- When: ${r.when}\n- Then: ${r.then}\n- Frame: ${r.frame}\n- Check: ${r.check}\n`).join('\n')}`).join('\n')}`);
w('fixed-classes.md', `# Fixed classes\n\n| class | build step | requirements or reason |\n|---|---|---|\n${Object.entries(classes).map(([c, v]) => `| ${c} | ${v.step || 'none'} | ${v.step ? R.filter(r => r.class === c).map(r => r.id).join(', ') : v.none} |`).join('\n')}\n`);
w('fix-on-purpose.md', `# Fix on purpose\n\nThe rebuild differs from the old app here, on purpose. Numbers marked proposal are frozen at phase 5 from old-app measurements. Seeded from the canvas postmortem (decisions page, pm2 frames) and the plan change "a window owns its processes".\n\n| id | old app | rebuild | source | step | requirement |\n|---|---|---|---|---|---|\n${fixes.map(f => `| ${f.join(' | ')} |`).join('\n')}\n`);
const none = Object.values(classes).filter(v => v.none).length;
console.log(`inventory ${inv.length}, requirements ${R.length}, classes with none ${none}, fix-on-purpose ${fixes.length}`, JSON.stringify(kinds));
