#!/usr/bin/env node
// Compares the TypeScript crawler (src/lib/crawl/facts.ts) against the Python crawler's
// output in ffv-decomp/generated-data, on the RPGe ROM.
//
// Usage: node scripts/parity-crawl.mjs <RPGe rom> <generated-data dir>
//
// Trigger/NPC switch checks are compared twice: raw, and after undoing a known bug in
// name_triggers.py, which swapped both the bank bit and the ON/OFF bit of $FB-$FE
// (see the C0/047C interpreter and C0/CA2F, C0/CA3C in the bank C0 disassembly).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRom } from '../src/lib/rom/load.ts';
import { crawl } from '../src/lib/crawl/facts.ts';

const [romPath, genDir] = process.argv.slice(2);
if (!romPath || !genDir) {
	console.error('usage: parity-crawl.mjs <rom> <generated-data dir>');
	process.exit(2);
}
const gen = (f) => JSON.parse(readFileSync(join(genDir, f), 'utf8'));

const { rom } = await loadRom('rom', new Uint8Array(readFileSync(romPath)), async (d) =>
	JSON.parse(readFileSync(`static/${d.url}`, 'utf8'))
);
const t0 = performance.now();
const facts = crawl(rom);
console.log(`crawled in ${Math.round(performance.now() - t0)} ms\n`);

const results = [];
function compare(label, pairs, show = 3) {
	let ok = 0;
	const bad = [];
	for (const [key, mine, theirs] of pairs) {
		if (mine === theirs) ok++;
		else bad.push(`${key}: ours ${mine} | python ${theirs}`);
	}
	results.push({ label, ok, total: pairs.length });
	console.log(`${ok === pairs.length ? 'ok  ' : 'DIFF'} ${label}: ${ok}/${pairs.length}`);
	for (const b of bad.slice(0, show)) console.log(`       ${b}`);
}
const ms = (list) => JSON.stringify([...list].map((x) => JSON.stringify(x)).sort());
// Python stored switch sets as sets, so compare unique entries.
const swRaw = (list) => JSON.stringify([...new Set(list.map((s) => JSON.stringify([s.id, s.state])))].sort());
const fixPython = (id, cond) => [id ^ 0x100, cond === 'checkON' ? 'OFF' : 'ON'];
const asPython = (id, cond) => [id, cond === 'checkON' ? 'ON' : 'OFF'];
const checks = (blocks) =>
	blocks.flatMap((b) => b.conditions.filter((c) => c.kind === 'switch').map((c) => [c.id, c.state]));

// ---- events ----
const pyEvents = gen('ffv_event_names_0-1939.json').events;
// Our decode is "in sync" if it ends with 'end' exactly on the script's last byte.
const inSync = (id) => {
	const s = rom.eventScript.item(id);
	const last = s.command[s.command.length - 1];
	return last?.key === 'end' && last.range.end === s.range.end - s.range.begin;
};
// name_events.py didn't know mapBackground ($F3) carries w*h bytes of tile data, so it read
// those tiles as opcodes. Events containing one are where the two crawlers can disagree.
const hasMapBackground = (id) => rom.eventScript.item(id).command.some((c) => c.key === 'mapBackground');
// name_events.py also stopped at the first $FF, missing code after it (Yes/No branches, e.g. event 494).
const hasEarlyEnd = (id) => rom.eventScript.item(id).command.slice(0, -1).some((c) => c.key === 'end');
const syncNote = (id) =>
	(inSync(id) ? ' [ours in sync' : ' [ours NOT in sync') + (hasMapBackground(id) ? ', has mapBackground]' : ']');
compare('event sizes', pyEvents.map((e) => [e.id + syncNote(e.id), facts.events[e.id].size, e.size]));
compare(
	'event addresses',
	pyEvents.map((e) => [e.id, (facts.events[e.id].fileOffset + 0xc00000).toString(16), e.address.slice(1).toLowerCase()])
);
compare(
	'event switch sets',
	pyEvents.map((e) => [e.id + syncNote(e.id), swRaw(facts.events[e.id].switchSets), swRaw(e.eventSwitches ?? [])])
);
compare(
	'event NPC-switch sets',
	pyEvents.map((e) => [e.id + syncNote(e.id), swRaw(facts.events[e.id].npcSwitchSets), swRaw(e.npcSwitches ?? [])]),
	20
);

// ---- trigger scripts ----
const pyTriggers = gen('ffv_trigger_scripts_0-703.json').triggerScripts;
const T = (id) => facts.triggers[id];
compare('trigger events', pyTriggers.map((t) => [t.id, JSON.stringify(T(t.id).blocks.map((b) => b.event)), JSON.stringify(t.events ?? [])]));
compare(
	'trigger switch checks (raw)',
	pyTriggers.map((t) => [t.id, ms(checks(T(t.id).blocks)), ms((t.eventSwitches ?? []).map((s) => asPython(s.id, s.condition)))])
);
compare(
	'trigger switch checks (python bug undone)',
	pyTriggers.map((t) => [t.id, ms(checks(T(t.id).blocks)), ms((t.eventSwitches ?? []).map((s) => fixPython(s.id, s.condition)))])
);
compare(
	'trigger placements',
	pyTriggers.map((t) => [
		t.id,
		ms((facts.triggerPlacements.get(t.id) ?? []).map((p) => [p.map, p.x, p.y])),
		ms((t.mapPlacements ?? []).map((p) => [p.mapId, p.x, p.y]))
	])
);
compare(
	'trigger button presses',
	pyTriggers.map((t) => [t.id, T(t.id).blocks.some((b) => b.conditions.some((c) => c.kind === 'button')), Boolean(t.buttonPress)])
);

// ---- NPC scripts ----
const pyNpc = gen('ffv_npc_switches_0-921.json').npcSwitches;
const N = (id) => facts.npcScripts[id];
compare('NPC script events', pyNpc.map((n) => [n.id, JSON.stringify(N(n.id).blocks.map((b) => b.event)), JSON.stringify(n.events ?? [])]));
compare('NPC script dialog (first)', pyNpc.map((n) => [n.id, N(n.id).dialogs[0] ?? null, n.dialogId ?? null]));
compare(
	'NPC placements',
	pyNpc.map((n) => [
		n.id,
		ms((facts.npcPlacements.get(n.id) ?? []).map((p) => [p.map, p.x, p.y])),
		ms((n.mapPlacements ?? []).map((p) => [p.mapId, p.x, p.y]))
	])
);
compare(
	'NPC switch checks (raw)',
	pyNpc.map((n) => [n.id, ms(checks(N(n.id).blocks)), ms((n.eventSwitchChecks ?? []).map((s) => asPython(s.id, s.condition)))])
);
compare(
	'NPC switch checks (python bug undone)',
	pyNpc.map((n) => [n.id, ms(checks(N(n.id).blocks)), ms((n.eventSwitchChecks ?? []).map((s) => fixPython(s.id, s.condition)))])
);

// ---- maps ----
const atlas = gen('ffv_map_atlas.json').maps;
const M = (id) => facts.maps[id];
compare('map songs', atlas.map((m) => [m.mapId, M(m.mapId).song, m.song]));
compare('map tilesets', atlas.map((m) => [m.mapId, M(m.mapId).tileset, m.tileset]));
compare('map battle groups', atlas.map((m) => [m.mapId, M(m.mapId).battleGroup, m.battleGroupId]));
const PROB = ['Normal', 'Low', 'High', 'Very High'];
compare('map battle probability', atlas.map((m) => [m.mapId, PROB[M(m.mapId).battleProbability], m.battleProbability]));
compare(
	'map event triggers',
	atlas.map((m) => [m.mapId, ms(M(m.mapId).eventTriggers.map((t) => [t.trigger, t.x, t.y])), ms((m.eventTriggers ?? []).map((t) => [t.triggerId, t.x, t.y]))])
);
const DIR = ['Up', 'Right', 'Down', 'Left'];
compare(
	'map entrances',
	atlas.map((m) => [
		m.mapId,
		ms(M(m.mapId).entrances.map((e) => [e.x, e.y, e.destMap, e.destX, e.destY])),
		ms((m.entrances ?? []).map((e) => [e.srcX, e.srcY, e.destMapId, e.destX, e.destY]))
	])
);
compare(
	'map entrance directions',
	atlas.map((m) => [
		m.mapId,
		ms(M(m.mapId).entrances.map((e) => DIR[e.direction] ?? null)),
		ms((m.entrances ?? []).map((e) => e.direction ?? null))
	])
);
compare(
	'map NPCs',
	atlas.map((m) => [
		m.mapId,
		ms(M(m.mapId).npcs.map((n) => [n.script, n.x, n.y])),
		ms((m.npcs ?? []).map((n) => [n.npcId, n.x, n.y]))
	])
);
compare(
	'map treasures',
	atlas.map((m) => [m.mapId, ms(M(m.mapId).treasures.map((t) => [t.x, t.y])), ms((m.treasures ?? []).map((t) => [t.x, t.y]))])
);

// Every event-level disagreement should be explained: our decode in sync, and the event
// contains mapBackground tile data (or it's the last event, which Python sized to the region end).
const explained = pyEvents.filter((e) => {
	const f = facts.events[e.id];
	const differs =
		swRaw(f.switchSets) !== swRaw(e.eventSwitches ?? []) ||
		swRaw(f.npcSwitchSets) !== swRaw(e.npcSwitches ?? []) ||
		f.size !== e.size;
	return differs;
});
const unexplained = explained.filter(
	(e) => !(inSync(e.id) && (hasMapBackground(e.id) || hasEarlyEnd(e.id) || e.id === pyEvents.length - 1))
);
console.log(
	`\nevent disagreements: ${explained.length}, unexplained: ${unexplained.length}` +
		(unexplained.length ? ' -> ' + unexplained.map((e) => e.id).join(' ') : '')
);
console.log(
	`  by cause: mapBackground ${explained.filter((e) => hasMapBackground(e.id)).length},` +
		` early end only ${explained.filter((e) => !hasMapBackground(e.id) && hasEarlyEnd(e.id)).length},` +
		` last-event size ${explained.filter((e) => e.id === pyEvents.length - 1).length}`
);

const allOk = results.every((r) => r.ok === r.total);
console.log(allOk ? '\nfull parity' : '\nsee DIFF lines above');
