// Builder pack: the requirements of one build step, minus the held-out feature (rebuild/held-out.md).
// Usage: node rebuild/tools/pack.mjs S9        print the pack for one step
//        node rebuild/tools/pack.mjs --self-test
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const heldOut = (read('held-out.md').match(/^Held-out:\s*(.+)$/m)?.[1] ?? '').split(/[,\s]+/).filter(Boolean);
assert(heldOut.length > 0, 'held-out.md has no "Held-out:" line');

export function pack(step) {
	const sec = read('requirements.md').split(/^## /m).find(s => s.startsWith(step + ' '));
	assert(sec, `no step ${step}`);
	return sec.split(/^### /m).slice(1).filter(b => !heldOut.includes(b.match(/^(R\d+)/)[1])).map(b => '### ' + b).join('\n');
}

const arg = process.argv[2];
if (arg === '--self-test') {
	const steps = [...read('requirements.md').matchAll(/^## (S\d+) /gm)].map(m => m[1]);
	const all = steps.map(pack).join('\n');
	for (const id of heldOut) {
		assert(read('requirements.md').includes(`### ${id} `), `${id} not in requirements.md`);
		assert(!all.includes(`### ${id} `), `held-out ${id} leaked into a pack`);
	}
	assert(all.match(/^### R\d+/gm).length === 80 - heldOut.length, 'pack should hold every other requirement');
	console.log(`ok: ${heldOut.join(',')} excluded; ${80 - heldOut.length} requirements in packs`);
} else console.log(pack(arg));
