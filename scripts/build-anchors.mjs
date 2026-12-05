#!/usr/bin/env node
// Finds the code in the RPGe ROM that reads each table of the definition through a 24-bit
// address (LDA $C83320,X and friends), and writes those sites with a few bytes of context
// to src/lib/rom/anchors.json. relocate.ts reads the same sites in a hack to see which
// tables it moved.
//
// Usage: node scripts/build-anchors.mjs <RPGe rom>

import { readFileSync, writeFileSync } from 'node:fs';

const [romPath] = process.argv.slice(2);
if (!romPath) {
	console.error('usage: build-anchors.mjs <RPGe rom>');
	process.exit(2);
}
let rom = new Uint8Array(readFileSync(romPath));
if (rom.length % 0x8000 === 0x200) rom = rom.subarray(0x200);
const def = JSON.parse(readFileSync('static/defs/ff5u-sfc.json', 'utf8'));

// Opcodes that take a 24-bit operand: ORA/AND/EOR/ADC/STA/LDA/CMP/SBC, long and long,X.
const LONG_OPS = new Set([0x0f, 0x1f, 0x2f, 0x3f, 0x4f, 0x5f, 0x6f, 0x7f, 0x8f, 0x9f, 0xaf, 0xbf, 0xcf, 0xdf, 0xef, 0xff]);
const BEFORE = 4; // context bytes before the opcode
const AFTER = 3; // context bytes after the operand
const CODE_END = 0x40000; // banks $C0-$C3 hold the field, battle and menu code
const SKIP = new Set(['snesHeader']); // its address shows up in data, not code

const begin = (range) => (typeof range === 'string' ? parseInt(range.split('-')[0], 16) : null);
const tables = [];
for (const [key, a] of Object.entries(def.assembly)) {
	if (SKIP.has(key)) continue;
	if (begin(a.range) >= 0xc00000) tables.push({ table: key, part: 'range', addr: begin(a.range) });
	if (begin(a.pointerTable?.range) >= 0xc00000) tables.push({ table: key, part: 'pointerTable', addr: begin(a.pointerTable.range) });
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const anchors = [];
for (const t of tables) {
	const [lo, mid, bank] = [t.addr & 0xff, (t.addr >> 8) & 0xff, t.addr >> 16];
	for (let i = BEFORE + 1; i < CODE_END - AFTER - 3; i++) {
		if (rom[i] !== lo || rom[i + 1] !== mid || rom[i + 2] !== bank || !LONG_OPS.has(rom[i - 1])) continue;
		const site = i - 1;
		anchors.push({
			...t,
			site,
			before: hex(rom.subarray(site - BEFORE, site + 1)), // context + opcode
			after: hex(rom.subarray(site + 4, site + 4 + AFTER))
		});
	}
}
anchors.sort((a, b) => a.site - b.site);
const out = {
	source: 'scripts/build-anchors.mjs on FF5 RPGe 1.1 (CRC32 17444605)',
	note: 'site = file offset of the opcode; before = context bytes then the opcode; after = bytes after the 3-byte operand',
	anchors
};
writeFileSync('src/lib/rom/anchors.json', JSON.stringify(out, null, '\t') + '\n');
console.log(`${anchors.length} sites for ${new Set(anchors.map((a) => `${a.table}.${a.part}`)).size} tables`);
