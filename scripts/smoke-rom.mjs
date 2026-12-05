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
import { nameAll } from '../src/lib/crawl/names.ts';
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
const human = JSON.parse(readFileSync('src/lib/crawl/human-names.json', 'utf8'));
const mapNames = JSON.parse(readFileSync('src/lib/crawl/map-names.json', 'utf8')).maps;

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
	const movedTables = new Set((info.relocation?.relocations ?? []).filter((m) => !m.applied).map((m) => m.table));
	if (movedTables.has('monsterName')) console.log('  skip monster 0 name: the hack moved monster names');
	else check('monster 0 name', rom.monsterName.item(0).text, 'Goblin');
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
	const tails = facts.events.filter((e) => e.tailBytes > 0).map((e) => `${e.id}:${e.tailBytes}`);
	const missing = facts.events.filter((e) => e.missingSegments).map((e) => e.id);
	console.log(`  events with unreachable tail bytes: ${tails.join(' ') || 'none'}; missing a branch segment: ${missing.join(' ') || 'none'}`);
	if (info.exactMatch) check('only the known RPGe tails (185, 429; 1090 is a lose-able battle)', JSON.stringify([tails, missing]), '[["185:15","429:2"],[]]');
	const rel = info.relocation;
	if (rel) {
		const fmt = (n) => '$' + n.toString(16).toUpperCase();
		for (const m of rel.relocations) console.log(`  moved ${m.table}.${m.part} ${fmt(m.from)} -> ${fmt(m.to)}: ${m.applied ? 'followed' : `not followed (${m.reason})`}`);
		if (rel.hooks.length) console.log(`  hooked table reads: ${rel.hooks.map((h) => `${h.table}.${h.part}`).join(' ')}`);
	}
	check('crawl found map exits', exits > 1000, true);

	// Every "is ON" check in a trigger/NPC script should wait on a switch some event turns ON.
	// This is how the corrected decode shows itself: Python's reading left 234 of 873 waiting
	// on switches nothing sets.
	const setOn = new Set([...facts.switchSetters].filter(([, l]) => l.some((x) => x.state === 'ON')).map(([id]) => id));
	let onChecks = 0;
	let orphanOn = 0;
	for (const [id, list] of facts.switchCheckers) {
		for (const c of list) if (c.state === 'ON') { onChecks++; if (!setOn.has(id)) orphanOn++; }
	}
	console.log(`  ${onChecks} "is ON" switch checks, ${orphanOn} on switches no event turns ON`);
	if (info.exactMatch) check('every "is ON" check has a setter', orphanOn, 0);

	const t1 = performance.now();
	const names = nameAll(rom, facts, { human, mapNames, unreliable: movedTables });
	const named = (list) => list.filter(Boolean).length;
	console.log(
		`  names: ${Math.round(performance.now() - t1)} ms; events ${named(names.events)}, triggers ${named(names.triggers)},` +
			` NPCs ${named(names.npcs)}, event switches ${named(names.eventSwitches)}`
	);
	check('event 16 keeps its human name', names.events[16]?.text, 'Game Start');
	check('event switch 12 keeps its human name', names.eventSwitches[12]?.text, 'Obtained Cornago Jar');
	if (info.exactMatch) {
		// $A0 picks from the running NPC's own dialog list (NPC 131 here), not global dialog 6.
		check('event 88 quotes NPC 131 dialog', names.events[88]?.tier === 'npc-dialog' && /dragon/.test(names.events[88].text), true);
		// The battle command takes an event battle group ($7F mask): group 24 is FlyingKillr.
		check('event 218 battle names group 24', /FlyingKillr/.test(names.events[218]?.text ?? ''), true);
	}

	const s16 = rom.eventScript.item(16);
	console.log(`  event 16 "${rom.stringTable.eventScript.string[16]?.fString()}" at ${formatSnes(fileToSnes(s16.range.begin + rom.eventScript.range.begin, 'hiROM'))}:`);
	for (const c of s16.command.slice(0, 5)) {
		console.log(`    ${c.key}: ${c.name}`);
	}
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
