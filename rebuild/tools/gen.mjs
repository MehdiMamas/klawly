// Generates rebuild/{inventory.json,inventory.md,requirements.md,fixed-classes.md,fix-on-purpose.md,trace.json}.
// Reads the OLD code at the pin with git (no checkout) and a local copy of the canvas hub.
// Usage: HUB=<dir of the klawly canvas> TXT=<dir of text dumps of the architecture frames> node gen.mjs
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { PIN, steps, reqs, classes, fixes, delta } from './areas.mjs';
const HUB = process.env.HUB, TXT = process.env.TXT, OUT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean);

// requirements
const R = reqs.map(([cls, step, frame, given, when, then, check], i) => ({ id: 'R' + (i + 1), class: cls, given, when, then, frame, step, check, failsOnEmpty: true }));
const pick = (re) => R.filter(r => re.test(r.then + ' ' + r.given + ' ' + r.when + ' ' + r.frame)).map(r => r.id);
const by = (step, re) => R.filter(r => r.step === step && (!re || re.test(r.given + r.then + r.frame))).map(r => r.id);
const cfg = R.find(r => r.class === 'config').id;
const inv = [];
const add = (kind, name, rs) => inv.push({ id: 'I' + (inv.length + 1), kind, name, requirements: [...new Set(rs.filter(Boolean))] });
const first = (step, re) => by(step, re)[0] || by(step)[0];

// settings (168) from the canvas settings frame
const prefixStep = [
  [/^(agents\.voice|claude\.voice)/, 'S4', /voice/], [/^claude\.(security|sandbox|agent\.permissions|agent\.autoMode)/, 'S3', /permission|Auto/],
  [/^claude\.(review|git|mergeConflicts|tend)/, 'S6'], [/^claude\.(models|composer|agent|editor|inlineEdit|autocomplete|preview)/, 'S4'],
  [/^klawly\.delegation|^claude\.(subagents|worktrees|goal)/, 'S7'], [/^claude\.auto\.cost/, 'S8', /cost/], [/^claude\.auto/, 'S3', /Auto/],
  [/^claude\.(automations|notifications)/, 'S8'], [/^klawly\.(sync|feedback)/, 'S11'], [/^claude\.plugins/, 'S10'],
];
const set = readFileSync(TXT + '/arch-settings.txt', 'utf8').split('\n').map(l => l.split(' | ')).filter(c => c.length >= 5 && /^[a-zA-Z]+(\.[A-Za-z]+)+$/.test(c[0]));
for (const c of set) { const p = prefixStep.find(([re]) => re.test(c[0])); add('setting', `${c[0]} (default ${c[1]}, ${c[2]}, ${c[3]})`, [cfg, p ? first(p[1], p[2]) : first('S9')]); }
// screens (421)
const scr = readdirSync(HUB + '/pages/screens/frames').filter(f => f.endsWith('.html') && f !== 'index.html');
const scrStep = (n) => /review/.test(n) ? ['S6', /Review/] : /settings/.test(n) ? ['S9', /Settings is open/] : /automation/.test(n) ? ['S8', /minute tick/] : /rewind|checkpoint/.test(n) ? ['S5', /Rewind/] : /feedback|share/.test(n) ? ['S11', /feedback/] : /keyboard/.test(n) ? ['S4', /Klawly command id/] : /workbench|explorer|outline|editor|shell/.test(n) ? ['S1', /workbench/] : /plan|cloud|github/.test(n) ? ['S7', /several agents/] : /history|context/.test(n) ? ['S5', /chats exist/] : ['S4', /Agent pane/];
for (const f of scr) { const [s, re] = scrStep(f); add('screen', f.replace('.html', ''), [first(s, re), R.find(r => /workbench is open/.test(r.given))?.id]); }
// commands (69)
const cmds = git('grep', '-ohE', "id: '(claude|klawly)[A-Za-z0-9_.]+'", PIN, '--', 'src/vs').map(l => l.slice(5, -1)).sort();
for (const c of [...new Set(cmds)]) add('control', 'command ' + c, [R.find(r => /Klawly command id/.test(r.given + r.when))?.id]);
// text: files with localize( in Klawly-owned folders (one line per source file; strings are in the canvas lit frames)
const own = /(claude|agentsVoice|klawly)/i;
const loc = git('grep', '-cE', 'localize\\(', PIN, '--', 'src/vs').map(l => l.replace(PIN + ':', '')).map(l => [l.slice(0, l.lastIndexOf(':')), +l.slice(l.lastIndexOf(':') + 1)])
  .filter(([p]) => own.test(p) && !/test/i.test(p) && !/extensions\/copilot|agentHost\/node\/copilot/.test(p));
const txtStep = (p) => /review/i.test(p) ? 'S6' : /setting|configuration/i.test(p) ? 'S9' : /automation|limit|cost/i.test(p) ? 'S8' : /plugin|signin|hook/i.test(p) ? 'S10' : /feedback|sync/i.test(p) ? 'S11' : /permission|secret|guard/i.test(p) ? 'S3' : /checkpoint|session|history/i.test(p) ? 'S5' : /agent|worker|delegat|worktree|remote|machine|plan|goal/i.test(p) ? 'S7' : 'S4';
for (const [p, n] of loc) add('text', `${p} (${n} localized strings)`, [first(txtStep(p))]);
// shared-process channels and local routes
const ch = git('grep', '-ohE', 'registerChannel\\((CLAUDE|KLAWLY)_[A-Z_]+', PIN, '--', 'src/vs/code/electron-utility/sharedProcess/sharedProcessMain.ts').map(l => l.split('(')[1]);
for (const c of ch) add('route', 'shared-process channel ' + c, [first('S2', /one stream-json/)]);
add('route', 'POST /mcp/{token}/klawly_permission (127.0.0.1)', pick(/bridge receives/));
add('route', 'POST /hook/{token}/{event} (127.0.0.1)', pick(/bridge receives/).concat(pick(/Claude fires a hook/)));
for (const r of ['klawly://agent/new', 'klawly://agent/open', 'klawly://agent/import']) add('route', r, [R.find(r2 => /klawly:\/\/ link/.test(r2.given)).id]);
for (const r of ['POST klawly-feedback.vercel.app/api/feedback', 'GET klawly-feedback.vercel.app/api/feedback/status', 'alpha update feed (relay)']) add('route', r, [R.find(r2 => /relay is called/.test(r2.when)).id]);
for (const r of ['POST github.com/login/device/code and /login/oauth/access_token', 'GET api.github.com/user and repos/<login>/<repo>/git/...']) add('route', r, [R.find(r2 => /sync is turned on/.test(r2.given)).id]);
for (const r of ['klawly review [status]', 'klawly automations run', 'klawly chat (--worktree, --resume)', '--agents-layout', '--background-start']) add('route', 'CLI ' + r, [R.find(r2 => /command line/.test(r2.given)).id]);
// jobs
const jobsR = R.find(r => /minute tick/.test(r.when)).id;
for (const j of ['minute tick', 'GitHub poll every 3 min', 'lease 60 s with heartbeat 20 s', 'catch-up for a gap over 5 min', 'OS schedule (launchd, Task Scheduler, systemd)', 'run-at-login item']) add('job', j, [jobsR]);
add('job', 'Klawly Sync every 5 min and 3 s after a change', [R.find(r => /sync is turned on/.test(r.given)).id]);
add('job', 'plan usage poll every 5 min while focused', [R.find(r => /usage poll/.test(r.when)).id]);
add('job', 'plugin catalog cache 5 min', [R.find(r => /catalog is shown/.test(r.given)).id]);
add('job', 'feedback auto-send retries 5 min, 30 min, hourly', [R.find(r => /relay is called/.test(r.when)).id]);
add('job', 'CI wait poll every 30 s', [R.find(r => /PR is being watched/.test(r.given)).id]);
add('job', 'chat search index save debounced 1 s', [R.find(r => /chats exist/.test(r.given)).id]);
// data stores
for (const d of ['agent-sessions/<id>/events.jsonl, session.json, reviews.json', 'agent database schemaVersion 2 (SessionIndexRecord)', 'checkpoints/<id>.json and checkpoint-objects blobs', 'agent-sessions/search-index.json', 'automations.json', 'permission grants (session and workspace)', 'klawly-sync local root ~/.klawly/claude with .syncbase and conflict files', 'plugin catalog cache with etag']) add('data', d, [R.find(r => /chats exist|turn is about to change|permission mode|automations exist|sync is turned on|catalog is shown/.test(r.given) && (d.includes('checkpoint') ? /checkpoint|turn is about/.test(r.given + r.frame) : true))?.id || R.find(r => r.class === 'migration').id, R.find(r => r.class === 'migration').id]);
// permissions, signing
for (const m of ['permission modes (incl. Allow Everything, Auto)', 'session and workspace grants', 'secret guard dialog (Send Anyway, Remove Secrets, Cancel)', 'loopback token']) add('permission', m, R.filter(r => r.class === 'permissions' || r.class === 'security').map(r => r.id).slice(0, 4));
for (const s of ['macOS Developer ID plus notary profile', 'macOS ad-hoc fallback', 'Windows unsigned (no Authenticode)', 'Linux tar.gz unsigned']) add('signing', s, [R.find(r => r.class === 'signing').id]);
// scripts, ci, plugin files
const sc = git('ls-tree', '-r', '--name-only', PIN, 'build/klawly');
for (const f of sc.filter(f => !f.includes('/test/'))) add('script', f, [first('S12', /scripts|workflows/)]);
for (const f of git('ls-tree', '--name-only', PIN, '.github/workflows/')) add('ci', f, [R.find(r => r.class === 'scripts-ci').id]);
for (const f of git('ls-tree', '-r', '--name-only', PIN, 'plugins/klawly', 'extensions/theme-klawly')) add(/theme/.test(f) ? 'data' : 'script', f, [first('S10', /bundled klawly skill|catalog/), f.startsWith('ext') ? R.find(r => /packag/.test(r.when)).id : null]);
// seen: pending (needs running app)
for (const s of ['Automations list screen', 'Automation Editor screen', 'every runtime state of the setup card on a real signed-out machine', 'Windows and Linux process ownership of a closed window', 'macOS package size and Squirrel update on a real Mac', 'crash card after a real CLI death', 'idle memory and start-to-composer time (frozen baseline, phase 5)']) add('seen', `seen: pending (needs running app): ${s}`, [R.find(r => /automations exist/.test(r.given)).id]);

const bad = inv.filter(i => !i.requirements.length); if (bad.length) { console.error('no requirement for', bad.slice(0, 5)); process.exit(1); }
// frames must exist
const okF = (f) => { const [p, n] = f.split('/'); return existsSync(p === 'architecture' ? `${TXT}/${n}.txt` : `${HUB}/pages/${p}/frames/${n}.html`) || existsSync(`${TXT}/../${p}/${n}.txt`); };
for (const r of R) if (!okF(r.frame)) { console.error('missing frame', r.frame); process.exit(1); }

const trace = { spec: { commit: PIN, canvas: 'klawly/v7 plus v8 wip rounds 6 to 8', delta }, steps, requirements: R, inventory: inv, classes };
const w = (f, s) => writeFileSync(OUT + f, s);
w('trace.json', JSON.stringify(trace, null, 1) + '\n');
w('inventory.json', JSON.stringify({ commit: PIN, lines: inv }, null, 1) + '\n');
const kinds = {}; for (const i of inv) kinds[i.kind] = (kinds[i.kind] || 0) + 1;
w('inventory.md', `# Inventory at ${PIN.slice(0, 10)}\n\nGenerated by tools/gen.mjs; inventory.json holds every line. ${inv.length} lines.\n\n| kind | lines |\n|---|---|\n${Object.entries(kinds).map(([k, n]) => `| ${k} | ${n} |`).join('\n')}\n\nGranularity: settings, screens, commands, channels, routes, jobs, data stores, scripts and workflows are one line each. Text is one line per source file with localized strings (the strings themselves are in the canvas architecture lit frames), not one line per string. Lines marked seen: pending need the running app.\n\n| id | kind | name | requirements |\n|---|---|---|---|\n${inv.map(i => `| ${i.id} | ${i.kind} | ${i.name.replace(/\|/g, '/')} | ${i.requirements.join(', ')} |`).join('\n')}\n`);
w('requirements.md', `# Requirements at ${PIN.slice(0, 10)}\n\nEach is given / when / then, with class, canvas frame, build step and check. The check text says what the test-writer role must write in phase 4; none exists yet (failsOnEmpty is declared, not proven).\n\n${steps.map(s => `## ${s.id} ${s.title}\n\n${R.filter(r => r.step === s.id).map(r => `### ${r.id} (${r.class})\n- Given: ${r.given}\n- When: ${r.when}\n- Then: ${r.then}\n- Frame: ${r.frame}\n- Check: ${r.check}\n`).join('\n')}`).join('\n')}`);
w('fixed-classes.md', `# Fixed classes\n\n| class | build step | requirements or reason |\n|---|---|---|\n${Object.entries(classes).map(([c, v]) => `| ${c} | ${v.step || 'none'} | ${v.step ? R.filter(r => r.class === c).map(r => r.id).join(', ') : v.none} |`).join('\n')}\n`);
w('fix-on-purpose.md', `# Fix on purpose\n\nThe rebuild differs from the old app here, on purpose. Numbers marked proposal are frozen at phase 5 from old-app measurements. Seeded from the canvas postmortem (decisions page, pm2 frames) and the plan change "a window owns its processes".\n\n| id | old app | rebuild | source | step |\n|---|---|---|---|---|\n${fixes.map(f => `| ${f.join(' | ')} |`).join('\n')}\n`);
const none = Object.values(classes).filter(v => v.none).length;
console.log(`inventory ${inv.length}, requirements ${R.length}, classes with none ${none}, fix-on-purpose ${fixes.length}`, JSON.stringify(kinds));
