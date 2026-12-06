#!/usr/bin/env node
// Readable event scripts on RPGe: every event reads without errors, every byte is covered,
// and the branch rules and sentences come out as expected on known events.
// Usage: node scripts/test-readable.mjs <RPGe rom>

import { readFileSync } from 'node:fs';
import { loadRom } from '../src/lib/rom/load.ts';
import { crawl } from '../src/lib/crawl/facts.ts';
import { readEvent } from '../src/lib/script/readable.ts';

let failures = 0;
function check(label, actual, expected) {
	const ok = JSON.stringify(actual) === JSON.stringify(expected);
	if (!ok) failures++;
	console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}
const { rom } = await loadRom('rpge', new Uint8Array(readFileSync(process.argv[2])), async (d) => JSON.parse(readFileSync(`static/${d.url}`, 'utf8')));
const facts = crawl(rom);
const read = (eventId) => readEvent({ rom, facts, eventId });
const flat = (parts) => parts.map((p) => (typeof p === 'string' ? p : p.ref ? `<${p.ref.kind} ${p.ref.id}>` : p.object !== undefined ? `<object ${p.object}>` : p.em ?? p.code)).join('');

const t0 = performance.now();
let errors = 0, steps = 0, generic = 0, gaps = 0, tails = 0;
const extentMismatch = [];
const genericKinds = new Map();
for (let e = 0; e < rom.eventScript.arrayLength; e++) {
	let r;
	try {
		r = read(e);
	} catch (err) {
		errors++;
		if (errors < 4) console.log(`  event ${e}: ${err.message}`);
		continue;
	}
	const all = [...r.segments, ...r.unreachable].flatMap((s) => s.steps);
	let at = 0;
	for (const s of all) {
		if (s.offset !== at) gaps++;
		at = s.offset + s.size;
	}
	if (at !== facts.events[e].size) gaps++;
	steps += all.length;
	for (const s of all) if (s.generic) { generic++; genericKinds.set(s.name, (genericKinds.get(s.name) ?? 0) + 1); }
	if (r.unreachable.some((s) => s.steps.some((x) => x.name !== 'End of Script'))) tails++;
	// Same answer as the crawler's extent rule (facts.ts), which ignores trailing $FF padding.
	// Segments that are only an End byte are padding; the rest count, End included.
	const tail = r.unreachable.filter((s) => s.steps.some((x) => x.name !== 'End of Script')).flatMap((s) => s.steps).reduce((n, x) => n + x.size, 0);
	if (tail !== facts.events[e].tailBytes) extentMismatch.push(`${e}:${tail}/${facts.events[e].tailBytes}`);
}
console.log(`read ${rom.eventScript.arrayLength} events, ${steps} steps, in ${Math.round(performance.now() - t0)} ms`);
console.log(`  steps listed by field (no sentence yet): ${generic}: ${[...genericKinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')}`);
check('no event throws', errors, 0);
check('every byte belongs to exactly one step', gaps, 0);
check('unreachable segments with real commands (185, 429 in RPGe)', tails, 2);
check('unreachable bytes match the crawler extent rule', extentMismatch.slice(0, 5), []);

const e16 = read(16);
check('event 16 first step', flat(e16.segments[0].steps[0].parts).length > 0, true);
const e137 = read(137);
check('event 137 has 2 segments', e137.segments.length, 2);
check('event 137 segment 2 is the No answer', flat(e137.segments[1].reachedBy), 'If the answer to <dialog ' + e137.segments[0].steps[0].parts[1].ref.id + '> is No');
check('event 137 asks', flat(e137.segments[0].steps[0].parts).startsWith('Ask <dialog'), true);
const e172 = read(172);
check('event 172: random branch reaches 4 segments', e172.segments.length, 4);
check('event 172: trailing End is unreachable', e172.unreachable.length, 1);
const e595 = read(595);
const rep = e595.segments[0].steps.findIndex((s) => s.name === 'Repeat');
check('event 595 repeat sentence', flat(e595.segments[0].steps[rep].parts), 'Repeat 10×: the next 2 bytes');
check('event 595 repeated step is nested', e595.segments[0].steps[rep + 1].depth, 1);
check('event 595 step after the repeat is back out', e595.segments[0].steps[rep + 2].depth, 0);
check('event 595 sets switch 12 ON', e595.segments[0].steps.some((s) => flat(s.parts) === 'Turn event switch <switch 12> ON'), true);
check('event 595 hides NPC 41', e595.segments[0].steps.some((s) => flat(s.parts) === 'Hide NPC <npc 41> (NPC switch 41 OFF)'), true);
check('event 15 goes to a map', flat(read(15).segments[0].steps[0].parts).startsWith('Go to map <map 13>'), true);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
