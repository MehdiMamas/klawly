#!/usr/bin/env node
// Traceability gate for a rebuild (references/rebuild-method.md): every requirement has a step and a check,
// every inventory line maps to a requirement or a named drop, every fixed class has a step or a written "none".
// node rebuild-trace.mjs <trace.json>   exit 0 = pass, 1 = failures, 2 = cannot read the file
// It checks that the links exist, not that they are true: frame is what the trace file says (the monitor checks that).
// It also fails on: an inventory line still marked "seen: pending", a requirement reached by no line (unless it has a written reason), and a fix-on-purpose row with no requirement.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export const FIXED = ['signing', 'permissions', 'config', 'security', 'spend', 'seeds', 'scripts-ci', 'release', 'logging', 'migration'];
export const KINDS = ['route', 'data', 'screen', 'control', 'job', 'setting', 'permission', 'signing', 'script', 'ci', 'text', 'seen'];
const text = (v) => typeof v === 'string' && v.trim() !== '';

export function trace(t) {
  const failures = [];
  const fail = (check, where, message) => failures.push({ check, where, message });
  // A list that is not a list, or holds something that is not an object, is reported and read as far as it can be.
  const list = (k) => {
    const v = t?.[k] ?? [];
    const rows = Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [];
    if (!Array.isArray(v) || rows.length !== v.length) fail('bad-shape', k, `"${k}" must be a list of objects`);
    return rows;
  };
  if (!t || typeof t !== 'object' || Array.isArray(t)) { fail('bad-shape', 'trace', 'the trace file must be one JSON object'); t = {}; }
  const stepRows = list('steps'), reqs = list('requirements'), inventory = list('inventory');
  const steps = new Set(), ids = new Set(), lines = new Set();
  const reached = new Set(inventory.flatMap((i) => (Array.isArray(i.requirements) ? i.requirements : [])));
  for (const r of reqs) if (!reached.has(r.id) && !text(r.reason)) fail('unreached', r.id ?? '(no id)', 'no inventory line reaches this requirement and it has no written reason');
  for (const s of stepRows) { if (!text(s.id) || steps.has(s.id)) fail('bad-id', s.id ?? '(no id)', 'step id is missing or used twice'); steps.add(s.id); }

  if (!text(t.spec?.commit)) fail('no-pin', 'spec', 'spec.commit is missing: the spec is taken from one commit of the old system');
  if (!reqs.length) fail('no-requirements', 'requirements', 'the requirement list is empty');

  for (const r of reqs) {
    const at = r.id ?? '(no id)';
    if (!text(r.id) || ids.has(r.id)) fail('bad-id', at, 'requirement id is missing or used twice');
    ids.add(r.id);
    for (const k of ['given', 'when', 'then', 'frame']) if (!text(r[k])) fail('incomplete', at, `"${k}" is missing`);
    if (r.class !== 'behaviour' && !FIXED.includes(r.class)) fail('bad-class', at, `class "${r.class}" is not behaviour or a fixed class`);
    if (!steps.has(r.step)) fail('no-step', at, text(r.step) ? `step "${r.step}" is not in steps` : 'no build step owns this requirement');
    if (!text(r.check)) fail('no-check', at, 'no check proves this requirement');
  }
  for (const s of stepRows) if (!reqs.some((r) => r.step === s.id)) fail('empty-step', s.id, 'no requirement belongs to this step');

  if (!inventory.length) fail('no-inventory', 'inventory', 'the inventory is empty');
  for (const i of inventory) {
    const at = i.id ?? i.name ?? '(no id)';
    if (!text(i.id) || lines.has(i.id)) fail('bad-id', at, 'inventory id is missing or used twice');
    lines.add(i.id);
    if (!KINDS.includes(i.kind)) fail('bad-kind', at, `kind "${i.kind}" is not one of ${KINDS.join(', ')}`);
    if (i.requirements != null && !Array.isArray(i.requirements)) { fail('bad-shape', at, '"requirements" must be a list'); continue; }
    if (text(i.name) && /^seen: pending/.test(i.name)) fail('seen-pending', at, 'still marked seen: pending, so the old app was not run for this line');
    const mapped = (i.requirements ?? []).length > 0;
    if (!mapped && !text(i.drop)) fail('unmapped', at, 'maps to no requirement and is not a named drop with a reason');
    for (const id of i.requirements ?? []) if (!ids.has(id)) fail('unmapped', at, `points at "${id}", which is not a requirement`);
  }

  const fixRows = t.fixes ?? [];
  if (!Array.isArray(fixRows) || !fixRows.length) fail('no-fixes', 'fixes', 'the fix-on-purpose list is missing or empty');
  else for (const f of fixRows) if (!f || !ids.has(f.requirement)) fail('fix-unmapped', f?.id ?? '(no id)', 'this fix-on-purpose row has no existing requirement');

  for (const c of FIXED) {
    const e = t.classes?.[c];
    if (!e || (!text(e.none) && !text(e.step))) { fail('class-missing', c, 'needs a build step, or "none" with a reason'); continue; }
    if (text(e.none) && text(e.step)) { fail('class-missing', c, 'has both a step and "none": pick one'); continue; }
    if (text(e.none)) { if (reqs.some((r) => r.class === c)) fail('class-missing', c, 'is "none" but a requirement has this class'); continue; }
    if (!steps.has(e.step)) fail('class-missing', c, `step "${e.step}" is not in steps`);
    else if (!reqs.some((r) => r.class === c && r.step === e.step)) fail('class-missing', c, `step "${e.step}" has no requirement of this class`);
  }
  return { failures, counts: { requirements: reqs.length, steps: steps.size, inventory: inventory.length } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let t;
  try { t = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); } catch (e) { console.error(`cannot read trace file: ${e.message}`); process.exit(2); }
  const r = trace(t);
  for (const f of r.failures) console.log(`FAIL ${f.check} ${f.where}: ${f.message}`);
  console.log(`${r.failures.length ? 'FAILED' : 'PASS'}: ${r.counts.requirements} requirements, ${r.counts.steps} steps, ${r.counts.inventory} inventory lines, ${r.failures.length} failures`);
  process.exit(r.failures.length ? 1 : 0);
}
