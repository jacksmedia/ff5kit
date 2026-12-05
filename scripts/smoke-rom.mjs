#!/usr/bin/env node
// Loads ROMs through the same code the app uses and checks known facts about them.
//
// Usage: npm run smoke -- <rom> [<rom> ...]
// Exit code is non-zero if any check fails. ROM paths are never stored anywhere.

import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { loadRom } from '../src/lib/rom/load.ts';
import { DEFINITIONS } from '../src/lib/rom/definitions.ts';
import { crawl } from '../src/lib/crawl/facts.ts';
import {
	addressInfo,
	fileToSnes,
	formatFile,
	formatSnes,
	parseAddress,
	snesToFile
} from '../src/lib/rom/address.ts';

let failures = 0;
function check(label, actual, expected) {
	const ok = actual === expected;
	if (!ok) failures++;
	console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}

const fetchDefinition = async (def) => JSON.parse(readFileSync(`static/${def.url}`, 'utf8'));

// Address math doesn't need a ROM.
console.log('address helpers');
check('hiROM $C8:49DC -> file', formatFile(snesToFile(0xc849dc, 'hiROM')), '0x0849DC');
check('hiROM mirror $48:49DC -> file', formatFile(snesToFile(0x4849dc, 'hiROM')), '0x0849DC');
check('hiROM mirror $08:C9DC -> file', formatFile(snesToFile(0x08c9dc, 'hiROM')), '0x08C9DC');
check('hiROM $08:49DC is not ROM', snesToFile(0x0849dc, 'hiROM'), null);
check('hiROM file -> snes', formatSnes(fileToSnes(0x0849dc, 'hiROM')), '$C8:49DC');
check('loROM file 0x0849DC -> snes', formatSnes(fileToSnes(0x0849dc, 'loROM')), '$90:C9DC');
check('loROM round trip', snesToFile(fileToSnes(0x0849dc, 'loROM'), 'loROM'), 0x0849dc);
check('parse "$C8:49DC"', parseAddress('$C8:49DC', 'hiROM')?.fileOffset, 0x0849dc);
check('parse "0x0849DC"', formatSnes(parseAddress('0x0849DC', 'hiROM')?.snes ?? 0), '$C8:49DC');
check(
	'mirrors of 0x08C9DC',
	addressInfo(0x08c9dc, 'hiROM').mirrors.map(formatSnes).join(' '),
	'$48:C9DC $88:C9DC $08:C9DC'
);

for (const path of process.argv.slice(2)) {
	console.log(`\n${basename(path)}`);
	const bytes = new Uint8Array(readFileSync(path));
	const { rom, info } = await loadRom(basename(path), bytes, fetchDefinition, DEFINITIONS[0]);
	const crcHex = info.crc32.toString(16).toUpperCase().padStart(8, '0');
	console.log(
		`  crc ${crcHex}, ${info.exactMatch ? 'exact match' : 'FALLBACK definition'} (${info.definition.key}),` +
			` size ${formatFile(bytes.length - (info.hadHeader ? 0x200 : 0))} vs expected ${formatFile(info.expectedSize)},` +
			` header "${info.headerTitle}", ${info.loadMs} ms`
	);

	// ff6tools' own address mapping must agree with ours on every $C0-$FF address we try.
	let disagree = 0;
	for (let a = 0xc00000; a <= 0xffffff; a += 0x1357) {
		if (rom.mapAddress(a) !== snesToFile(a, 'hiROM')) disagree++;
	}
	check('address helpers agree with romtools', disagree, 0);

	check('event scripts', rom.eventScript.arrayLength, 1940);
	check('trigger scripts', rom.triggerScript.arrayLength, 704);
	check('event switch 12 label', rom.stringTable.eventSwitch.string[12]?.fString(), 'Obtained Cornago Jar');
	check('event script 1407 label', rom.stringTable.eventScript.string[1407]?.fString(), 'Restore Party HP/MP/Status');
	check('monster 0 name', rom.monsterName.item(0).text, 'Goblin');
	check('map 1 title', rom.mapProperties.item(1).title.fString?.() !== undefined, true);

	// Decode every event script. This exercises the FF5Script delegate, which rebuilds
	// switch numbers 256-511 from the opcode's bank bits.
	let commands = 0;
	let highSwitch = 0;
	let errors = 0;
	for (let i = 0; i < rom.eventScript.arrayLength; i++) {
		try {
			const script = rom.eventScript.item(i);
			commands += script.command.length;
			for (const c of script.command) {
				if (c.key === 'switch' && c.switch.value >= 0x100) highSwitch++;
			}
		} catch (e) {
			if (errors++ < 3) console.log(`  event ${i}: ${e.message}`);
		}
	}
	console.log(`  decoded ${commands} event commands, ${highSwitch} touch switches 256-511`);
	check('event scripts decoded without errors', errors, 0);
	check('FF5Script delegate produced switches >= 256', highSwitch > 0, true);

	// Every non-empty event should decode to an 'end' landing exactly on its last byte.
	// A decoder that lost its place (unknown opcode, wrong length) won't.
	// On a hack read with the RPGe definition this can legitimately fail where the hack
	// changed things, so there it's a warning that names the events instead of a failure.
	let empty = 0;
	const outOfSync = [];
	for (let i = 0; i < rom.eventScript.arrayLength; i++) {
		const s = rom.eventScript.item(i);
		const len = s.range.end - s.range.begin;
		if (len === 0) { empty++; continue; }
		const last = s.command[s.command.length - 1];
		if (!(last?.key === 'end' && last.range.end === len)) outOfSync.push(i);
	}
	console.log(`  ${empty} empty event slots`);
	if (info.exactMatch) {
		check('non-empty events decode in sync', outOfSync.length, 0);
	} else if (outOfSync.length) {
		console.log(`  warn events not in sync with the RPGe layout (hack differs here): ${outOfSync.join(' ')}`);
	} else {
		console.log('  ok   non-empty events decode in sync (hack fits the RPGe layout)');
	}

	const t0 = performance.now();
	const facts = crawl(rom);
	const ms = Math.round(performance.now() - t0);
	const setters = [...facts.switchSetters.keys()].length;
	const checked = [...facts.switchCheckers.keys()].length;
	const exits = facts.maps.reduce((n, m) => n + m.entrances.length, 0);
	console.log(`  crawl: ${ms} ms, ${setters} switches set by events, ${checked} checked by scripts, ${exits} map exits`);
	check('crawl found map exits', exits > 1000, true);

	const s16 = rom.eventScript.item(16);
	console.log(`  event 16 "${rom.stringTable.eventScript.string[16]?.fString()}" at ${formatSnes(fileToSnes(s16.range.begin + rom.eventScript.range.begin, 'hiROM'))}:`);
	for (const c of s16.command.slice(0, 5)) {
		console.log(`    ${c.key}: ${c.name}`);
	}
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
