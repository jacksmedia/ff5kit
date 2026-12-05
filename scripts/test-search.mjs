#!/usr/bin/env node
// Search behavior on RPGe: names, ids, kind prefixes, addresses, dialog text, your labels.
// Usage: node scripts/test-search.mjs <RPGe rom>

import { readFileSync } from 'node:fs';
import { loadRom } from '../src/lib/rom/load.ts';
import { analyze } from '../src/lib/crawl/analyze.ts';
import { buildIndex, search } from '../src/lib/search/index.ts';

let failures = 0;
function check(label, actual, expected) {
	const ok = actual === expected;
	if (!ok) failures++;
	console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}

const { rom, info } = await loadRom('rpge', new Uint8Array(readFileSync(process.argv[2])), async (d) => JSON.parse(readFileSync(`static/${d.url}`, 'utf8')));
const analysis = analyze(rom);
let t0 = performance.now();
const index = buildIndex(rom, analysis, {}, info.mode);
console.log(`index: ${index.entries.length} entries in ${Math.round(performance.now() - t0)} ms`);

const top = (q, n = 1) => search(index, q).slice(0, n).map((h) => h.entry.key).join(' ');
const has = (q, key, n = 10) => search(index, q).slice(0, n).some((h) => h.entry.key === key);

check('"game start" -> event 16', top('game start'), 'event:16');
check('"event 16"', top('event 16'), 'event:16');
check('"e16"', top('e16'), 'event:16');
check('"16" lists event 16 first', top('16'), 'event:16');
check('"sw 12"', top('sw 12'), 'switch:12');
check('"cornago" finds switch 12', has('cornago', 'switch:12'), true);
check('"$C8:4A39" (event 16 start)', top('$C8:4A39'), 'event:16');
check('"0x084A3B" is 2 bytes into event 16', search(index, '0x084A3B')[0]?.note, '2 bytes into it');
check('"maps" lists maps', search(index, 'maps').every((h) => h.entry.ref.kind === 'map'), true);
check('"map tule" finds a Tule map', /tule/i.test(search(index, 'map tule')[0]?.entry.title ?? ''), true);
check('"dragon" reaches dialog text', search(index, 'dragon', 100).some((h) => h.entry.ref.kind === 'dialog'), true);
check('"npc 8" is a human name', search(index, 'npc 8')[0]?.entry.tier, 'human');

t0 = performance.now();
for (const q of ['a', 'the', 'kupo', 'butz', 'crystal', 'piano']) search(index, q);
console.log(`  6 broad queries in ${Math.round(performance.now() - t0)} ms`);

const withLabel = buildIndex(rom, analysis, { 'event:88': { label: "Lenna's dragon talk", updated: '2026-12-05T00:00:00Z' } }, info.mode);
check('your label wins the title', withLabel.title({ kind: 'event', id: 88 }), "Lenna's dragon talk");
check('your label is tier "yours"', withLabel.get({ kind: 'event', id: 88 })?.tier, 'yours');
check('search finds your label', search(withLabel, "lenna's dragon")[0]?.entry.key, 'event:88');
check('the auto name is kept', withLabel.get({ kind: 'event', id: 88 })?.auto?.tier, 'npc-dialog');

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
