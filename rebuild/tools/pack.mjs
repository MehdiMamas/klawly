// Builder pack: one step's requirements, inventory lines, frames and checks, with the held-out feature (rebuild/held-out.md) removed everywhere.
// Usage: node rebuild/tools/pack.mjs S9              print the pack for one step
//        node rebuild/tools/pack.mjs --strings       print strings.json without the held-out strings
//        node rebuild/tools/pack.mjs --self-test
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const heldOut = (read('held-out.md').match(/^Held-out:\s*(.+)$/m)?.[1] ?? '').split(/[,\s]+/).filter(Boolean);
assert(heldOut.length > 0, 'held-out.md has no "Held-out:" line');

// What the held-out feature owns, read from the feature map so nothing is typed twice.
const feature = JSON.parse(read('source/features.json')).features?.find?.(f => f.key === 'import')
	?? JSON.parse(read('source/features.json')).find?.(f => f.key === 'import');
assert(feature, 'features.json has no "import" feature');
const heldFrame = feature.frame;
const heldCommands = feature.commands;
const heldFiles = feature.service_files;
// Strings of the feature, plus the two setup-card strings that point at it.
const heldKey = /^(claudeImport|claudeReadyHintImport|claudeSetupImportLink|claudeUndoImport)/;
const isHeldString = (s) => heldKey.test(s.key) || heldFiles.includes(s.file);

const inventory = JSON.parse(read('inventory.json')).lines;
const heldLine = (l) => l.requirements.some(r => heldOut.includes(r));
const heldCommandLines = inventory.filter(l => l.kind === 'control' && l.id.startsWith('control:command ') && heldLine(l)).length;
const commandLines = inventory.filter(l => l.id.startsWith('control:command ')).length;

// Sentences in other steps that mention the held-out feature. Each must match, or the pack fails loudly.
const redactions = [
	[/Two optional links sit under the buttons: "Import settings from EDITORS\.\.\." \([^)]*\) and "Sign in/, 'One optional link sits under the buttons: "Sign in'],
	[new RegExp(`the count at the pin is ${commandLines}, `), `the count at the pin is ${commandLines - heldCommandLines}, `],
];
// The full-app command count also sits in inventory line names (the registry dump line); it must read the reduced count.
const fixCount = (t) => t.replaceAll(`${commandLines} commands`, `${commandLines - heldCommandLines} commands`);

export function steps() { return [...read('requirements.md').matchAll(/^## (S\d+) /gm)].map(m => m[1]); }

export function pack(step) {
	const sec = read('requirements.md').split(/^## /m).find(s => s.startsWith(step + ' '));
	assert(sec, `no step ${step}`);
	const blocks = sec.split(/^### /m).slice(1).map(b => {
		const id = b.match(/^(R\d+) /)?.[1];
		assert(id, `heading is not a requirement id: ### ${b.slice(0, 40)}`);
		return { id, text: b };
	}).filter(b => !heldOut.includes(b.id));
	let reqText = blocks.map(b => '### ' + b.text).join('\n');
	for (const [re, to] of redactions) reqText = reqText.replace(re, to);
	const ids = blocks.map(b => b.id);
	const lines = inventory.filter(l => !heldLine(l) && l.requirements.some(r => ids.includes(r))).map(l => `- ${l.id} | ${fixCount(l.name)} | ${l.requirements.join(',')}`);
	const frames = [...new Set([...reqText.matchAll(/^- Frame: (.+)$/gm)].map(m => m[1]))].filter(f => f !== heldFrame);
	return `## ${step} requirements\n\n${reqText}\n## ${step} inventory lines (${lines.length})\n\n${lines.join('\n')}\n\n## ${step} frames\n\n${frames.join('\n')}\n`;
}

export function strings() {
	const all = JSON.parse(read('strings.json'));
	return JSON.stringify({ ...all, strings: all.strings.filter(s => !isHeldString(s)) }, null, 1);
}

const arg = process.argv[2];
if (arg === '--self-test') {
	const all = steps().map(pack).join('\n') + strings();
	// Every held-out marker, and the full-app command count, must be gone from every pack.
	const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const markers = new RegExp([...heldOut, heldFrame, ...heldCommands, ...heldFiles].map(esc).join('|') + '|undoimport|claudeimport|importfrom|setupimportlink|claudecodeimporter|import settings from|undo import|readyhintimport|' + esc(`${commandLines} commands`) + '|' + esc(`count at the pin is ${commandLines}`), 'i');
	const leakCheck = (text) => { const m = text.match(markers); assert(!m, `held-out marker leaked into a pack: ${m?.[0]}`); };
	leakCheck(all);
	assert.throws(() => leakCheck(all + ' claude.UndoImport'), 'leak check must fail on an injected marker');
	assert.throws(() => leakCheck(all + ` ${commandLines} commands`), 'leak check must fail on the full command count');
	for (const [re] of redactions) assert(re.test(read('requirements.md')), `redaction no longer matches: ${re}`);
	const total = (read('requirements.md').match(/^### R\d+/gm) ?? []).length;
	const inPacks = (steps().map(pack).join('\n').match(/^### R\d+/gm) ?? []).length;
	assert(total > 0 && inPacks === total - heldOut.length, `packs hold ${inPacks} of ${total - heldOut.length} expected requirements`);
	assert(heldCommandLines === heldCommands.length, `inventory has ${heldCommandLines} held-out command lines, feature map lists ${heldCommands.length}`);
	// The checker must see a leak: put the marker back and expect a failure.
	assert(read('inventory.md').includes(heldCommands[0]), 'sanity: marker exists in the full inventory');
	console.log(`ok: ${heldOut.join(',')} removed from ${steps().length} packs and strings; ${inPacks} of ${total} requirements packed`);
} else if (arg === '--strings') console.log(strings());
else console.log(pack(arg));
