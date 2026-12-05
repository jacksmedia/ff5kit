#!/usr/bin/env node
// Runs the crawler and namer on a ROM and compares the new names with the labels shipped in
// static/defs/ff5u-sfc.json (made by the Python pipeline). Prints a summary and writes every
// row to a TSV for review.
//
// Usage: node scripts/names-diff.mjs <rom> [<out.tsv>] [<ffv_event_switches json>]
// The optional event-switch JSON (ffv-decomp/generated-data) adds the Python tier per switch.

import { readFileSync, writeFileSync } from 'node:fs';
import { loadRom } from '../src/lib/rom/load.ts';
import { crawl } from '../src/lib/crawl/facts.ts';
import { nameAll } from '../src/lib/crawl/names.ts';

const [romPath, outPath = 'scratch/name-changes.tsv', pyEsPath] = process.argv.slice(2);
if (!romPath) {
	console.error('usage: names-diff.mjs <rom> [<out.tsv>] [<ffv_event_switches json>]');
	process.exit(2);
}
const def = JSON.parse(readFileSync('static/defs/ff5u-sfc.json', 'utf8'));
const human = JSON.parse(readFileSync('src/lib/crawl/human-names.json', 'utf8'));
const mapNames = JSON.parse(readFileSync('src/lib/crawl/map-names.json', 'utf8')).maps;
const { rom } = await loadRom('rom', new Uint8Array(readFileSync(romPath)), async () => structuredClone(def));

let t0 = performance.now();
const facts = crawl(rom);
const crawlMs = Math.round(performance.now() - t0);
t0 = performance.now();
const names = nameAll(rom, facts, { human, mapNames });
console.log(`crawl ${crawlMs} ms, names ${Math.round(performance.now() - t0)} ms\n`);

const pyTier = new Map();
if (pyEsPath) {
	for (const s of JSON.parse(readFileSync(pyEsPath, 'utf8')).eventSwitches) pyTier.set(s.id, s.nameTier);
}

const tables = [
	['events', def.assembly.eventScript.stringTable.string],
	['triggers', def.assembly.triggerScript.stringTable.string],
	['npcs', def.stringTable.npcSwitch.string],
	['eventSwitches', def.stringTable.eventSwitch.string],
	['battleGroupsEvent', def.assembly.battleGroupEvent.stringTable.string],
	['battleGroupsRandom', def.assembly.battleGroupRandom.stringTable.string]
];
// The shipped labels number duplicates with a "(n) " prefix; ours use a " (n)" suffix.
const bare = (s) => (s ?? '').replace(/^\(\d+\) /, '').replace(/ \(\d+\)$/, '');

const rows = [['table', 'id', 'status', 'tier', 'python tier', 'old', 'new', 'why']];
for (const [key, old] of tables) {
	const list = names[key];
	const tiers = {};
	const status = { same: 0, changed: 0, new: 0, dropped: 0, none: 0 };
	for (let i = 0; i < list.length; i++) {
		const n = list[i];
		const o = old[i];
		const s = !n && !o ? 'none' : !o ? 'new' : !n ? 'dropped' : bare(n.text) === bare(o) ? 'same' : 'changed';
		status[s]++;
		if (n) tiers[n.tier] = (tiers[n.tier] ?? 0) + 1;
		if (s !== 'none') rows.push([key, i, s, n?.tier ?? '', key === 'eventSwitches' ? pyTier.get(i) ?? '' : '', o ?? '', n?.text ?? '', n?.why ?? '']);
	}
	const named = list.filter(Boolean).length;
	console.log(`${key}: ${named}/${list.length} named (shipped ${Object.keys(old).length})`);
	console.log(`  same ${status.same}, changed ${status.changed}, new ${status.new}, dropped ${status.dropped}`);
	console.log(`  tiers: ${Object.entries(tiers).sort((a, b) => b[1] - a[1]).map(([t, c]) => `${t} ${c}`).join(', ')}`);
}

if (pyTier.size) {
	// The labels built from trigger/NPC checks, which Python read with the wrong switch and polarity.
	const suspect = rows.filter((r) => r[0] === 'eventSwitches' && ['npc-gated', 'check-only'].includes(r[4]));
	const moved = suspect.filter((r) => r[2] !== 'same');
	console.log(`\nshipped event-switch labels from Python's npc-gated/check-only tiers: ${suspect.length}, now different: ${moved.length}`);
	for (const r of moved.slice(0, 8)) console.log(`  ESw ${r[1]}: ${r[5]}  ->  ${r[6] || '(no name)'}`);
}

const tsv = (x) => String(x).replace(/[\t\n]/g, ' ');
writeFileSync(outPath, rows.map((r) => r.map(tsv).join('\t')).join('\n') + '\n');
console.log(`\nwrote ${rows.length - 1} rows to ${outPath}`);
