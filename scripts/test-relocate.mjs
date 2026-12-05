#!/usr/bin/env node
// Tests the hack table-override layer on a synthetic hack: RPGe with the event pointer table
// copied into free space and the code that reads it patched to the new address. The loader
// should find the move, follow it, and decode the same events. Nothing is written to disk.
//
// Usage: node scripts/test-relocate.mjs <RPGe rom>

import { readFileSync } from 'node:fs';
import { loadRom } from '../src/lib/rom/load.ts';
import { DEFINITIONS } from '../src/lib/rom/definitions.ts';
import { ROMObject } from '../src/lib/ff6tools/ff6tools.js';

const anchors = JSON.parse(readFileSync('src/lib/rom/anchors.json', 'utf8')).anchors;
const fetchDefinition = async (d) => JSON.parse(readFileSync(`static/${d.url}`, 'utf8'));

let failures = 0;
function check(label, actual, expected) {
	const ok = actual === expected;
	if (!ok) failures++;
	console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}

const rpge = new Uint8Array(readFileSync(process.argv[2]));
const OLD = 0xc83320; // event pointer table, 1940 x 3 bytes
const SIZE = 1940 * 3;
const NEW = 0xe37400; // inside a $FF run in RPGe (file 0x2372B7-0x270000)

const hack = rpge.slice();
for (let i = 0; i < SIZE; i++) {
	if (rpge[NEW - 0xc00000 + i] !== 0xff) throw new Error('target is not free space');
}
hack.set(rpge.subarray(OLD - 0xc00000, OLD - 0xc00000 + SIZE), NEW - 0xc00000);
hack.fill(0, OLD - 0xc00000, OLD - 0xc00000 + SIZE); // the old copy is gone
const sites = anchors.filter((a) => a.table === 'eventScript' && a.part === 'pointerTable');
for (const a of sites) {
	hack[a.site + 1] = NEW & 0xff;
	hack[a.site + 2] = (NEW >> 8) & 0xff;
	hack[a.site + 3] = NEW >> 16;
}
console.log(`synthetic hack: event pointer table $C8:3320 -> $E3:7400, ${sites.length} code sites patched`);

const base = await loadRom('rpge', rpge, fetchDefinition);
const moved = await loadRom('hack', hack, fetchDefinition, DEFINITIONS[0]);
const r = moved.info.relocation;
check('one relocation found', r?.relocations.length, 1);
check('it is the event pointer table', `${r?.relocations[0]?.table}.${r?.relocations[0]?.part}`, 'eventScript.pointerTable');
check('it was applied', r?.relocations[0]?.applied, true);
check('no hooks reported', r?.hooks.length, 0);

let same = 0;
for (let i = 0; i < 1940; i++) {
	const a = base.rom.eventScript.item(i);
	const b = moved.rom.eventScript.item(i);
	if (a.range.begin === b.range.begin && a.command.length === b.command.length) same++;
}
check('all 1940 events decode as in RPGe', same, 1940);

// Control: the same hack decoded without the override doesn't match.
const blind = ROMObject.create(null, await fetchDefinition(DEFINITIONS[0]));
blind.disassemble(hack);
let blindSame = 0;
for (let i = 0; i < 1940; i++) {
	if (blind.eventScript.item(i).range.begin === base.rom.eventScript.item(i).range.begin) blindSame++;
}
check('control: without the override, events decode differently', blindSame < 1940, true);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
