// The crawler, part 1: read facts and links out of a decoded ROM.
//
// This is a port of ffv-decomp/analysis-tools (name_events.py, name_triggers.py,
// name_npc_switches.py, name_entrance_triggers.py, build_map_atlas.py). The Python
// scripts parsed bytes with their own opcode tables. This version reads the commands
// ff6tools already decoded, so it follows a hack's own pointer tables and picks up the
// FF5Script corrections (switches 256-511, trigger check polarity) for free.
//
// Nothing here makes up names. Naming is part 2 (names.ts), built on these facts.
/* eslint-disable @typescript-eslint/no-explicit-any */

export type OnOff = 'ON' | 'OFF';

export interface SwitchRef {
	id: number;
	state: OnOff;
}

export type Condition =
	| { kind: 'switch'; id: number; state: OnOff }
	| { kind: 'direction'; direction: number }
	| { kind: 'button' }
	| { kind: 'ram'; op: string; ram: number; value: number };

/** One "if ... then run event N" block of a trigger or NPC script. */
export interface Block {
	conditions: Condition[];
	event: number;
}

export interface EventFacts {
	id: number;
	fileOffset: number;
	size: number;
	dialogs: number[];
	/**
	 * Every dialog the event shows, in script order. 'npc' is $A0 "Show NPC Dialogue":
	 * its id is a 1-based position in the running NPC's own dialog list, not a dialog id.
	 */
	dialogRefs: { kind: 'dialog' | 'yesNo' | 'npc'; id: number }[];
	switchSets: SwitchRef[];
	npcSwitchSets: SwitchRef[];
	/** Events this one calls (Call Subroutine, timer events). */
	calls: number[];
	battles: number[];
	/** Maps this event sends the party to. */
	mapChanges: number[];
	shops: number[];
	/** Inn price index (0 = 10 gil ... 7 = 80 gil). */
	inns: number[];
	cutscenes: number[];
	/** Coarse command groups present, for describing events with no dialog. */
	features: EventFeature[];
	commandCount: number;
	/**
	 * Bytes after the script's last reachable segment, not counting $FF padding. A script
	 * is one 'end'-terminated segment plus one per Yes/No dialog, n per branchRandom n, and
	 * 14 per branchCharacters (that rule fits 1920 of RPGe's 1922 events). Large values
	 * usually mean leftover data, e.g. free space after the last event of a hack.
	 */
	tailBytes: number;
	/** The script has fewer 'end' segments than its branches need. */
	missingSegments: boolean;
}

export type EventFeature = 'item' | 'objects' | 'party' | 'sound' | 'fade' | 'battleSwitch' | 'tiles';

// Opcode ranges, as in name_events.py: $00-$6F move the party, $80-$9F act on objects.
function featureOf(op: number): EventFeature | null {
	if (op <= 0x6f) return 'party';
	if (op >= 0x80 && op <= 0x9f) return 'objects';
	if (op === 0xa6 || op === 0xa7) return 'battleSwitch';
	if (op === 0xaa || op === 0xab) return 'item';
	if (op === 0xb4 || op === 0xb5) return 'sound';
	if (op === 0xc3 || op === 0xc4) return 'fade';
	return null;
}

export interface ScriptFacts {
	id: number;
	fileOffset: number;
	size: number;
	blocks: Block[];
	/**
	 * NPC scripts only: dialogs listed after the 'end' marker. Generic events
	 * "NPC Dialog 1-8" show one of these by position; the first is the default.
	 */
	dialogs: number[];
}

export interface Placement {
	map: number;
	x: number;
	y: number;
}

export interface MapFacts {
	id: number;
	title: number;
	song: number;
	tileset: number;
	battleGroup: number;
	battleProbability: number;
	eventTriggers: { trigger: number; x: number; y: number }[];
	entrances: {
		x: number;
		y: number;
		destMap: number;
		destX: number;
		destY: number;
		direction: number | null;
	}[];
	npcs: { script: number; x: number; y: number; graphics: number }[];
	treasures: { x: number; y: number }[];
}

export interface Facts {
	events: EventFacts[];
	triggers: ScriptFacts[];
	npcScripts: ScriptFacts[];
	maps: MapFacts[];
	// Reverse links, built once so views don't have to scan.
	switchSetters: Map<number, { event: number; state: OnOff }[]>;
	switchCheckers: Map<number, { kind: 'trigger' | 'npc'; id: number; state: OnOff }[]>;
	npcSwitchSetters: Map<number, { event: number; state: OnOff }[]>;
	/** Which events each event is called by. */
	callers: Map<number, number[]>;
	/** Trigger script -> where it sits on maps. */
	triggerPlacements: Map<number, Placement[]>;
	/** NPC script -> where it sits on maps. */
	npcPlacements: Map<number, Placement[]>;
	/** Event -> trigger / NPC scripts that can run it. */
	eventRunBy: Map<number, { kind: 'trigger' | 'npc'; id: number }[]>;
	/** Dialog -> events that show it directly, and NPCs that list it. */
	dialogShownBy: Map<number, { kind: 'event' | 'npc'; id: number }[]>;
	/** Map -> exits from other maps that lead to it. */
	mapEntrancesTo: Map<number, { map: number; x: number; y: number }[]>;
	/** Event -> maps it sends the party to are in EventFacts; this is map -> events that go there. */
	mapReachedBy: Map<number, number[]>;
}

const v = (cmd: any, key: string): number => cmd[key]?.value;

function push<K, T>(map: Map<K, T[]>, key: K, value: T) {
	const list = map.get(key);
	if (list) list.push(value);
	else map.set(key, [value]);
}

function readEvent(rom: any, i: number): EventFacts {
	const arr = rom.eventScript;
	const script = arr.item(i);
	const f: EventFacts = {
		id: i,
		fileOffset: arr.range.begin + script.range.begin,
		size: script.range.end - script.range.begin,
		dialogs: [],
		dialogRefs: [],
		switchSets: [],
		npcSwitchSets: [],
		calls: [],
		battles: [],
		mapChanges: [],
		shops: [],
		inns: [],
		cutscenes: [],
		features: [],
		commandCount: script.command.length,
		tailBytes: 0,
		missingSegments: false
	};
	const features = new Set<EventFeature>();
	for (const c of script.command) {
		const feature = featureOf(v(c, 'opcode'));
		if (feature) features.add(feature);
		if (c.key === 'mapBackground') features.add('tiles');
		if (c.key === 'objectPositionAbs' || c.key === 'objectPositionRel') features.add('objects');
		switch (c.key) {
			case 'dialog':
			case 'dialogYesNo':
				f.dialogs.push(v(c, 'dialog'));
				f.dialogRefs.push({ kind: c.key === 'dialog' ? 'dialog' : 'yesNo', id: v(c, 'dialog') });
				break;
			case 'npcDialog':
				f.dialogRefs.push({ kind: 'npc', id: v(c, 'dialog') });
				break;
			case 'inn':
				f.inns.push(v(c, 'price'));
				break;
			case 'cutscene':
				f.cutscenes.push(v(c, 'cutscene'));
				break;
			case 'switch':
				// onOff: 0 = On, 1 = Off (after FF5Script.didDisassemble)
				f.switchSets.push({ id: v(c, 'switch'), state: v(c, 'onOff') ? 'OFF' : 'ON' });
				break;
			case 'npcSwitch':
				f.npcSwitchSets.push({ id: v(c, 'switch'), state: v(c, 'onOff') === 0xca ? 'ON' : 'OFF' });
				break;
			case 'jumpSub':
			case 'timerStart':
				f.calls.push(v(c, 'event'));
				break;
			case 'battle':
				f.battles.push(v(c, 'battle'));
				break;
			case 'map':
				f.mapChanges.push(v(c, 'map'));
				break;
			case 'shop':
				f.shops.push(v(c, 'shop'));
				break;
		}
	}
	f.features = [...features];
	Object.assign(f, scriptExtent(script, f.size));
	return f;
}

function scriptExtent(script: any, size: number): { tailBytes: number; missingSegments: boolean } {
	if (size === 0) return { tailBytes: 0, missingSegments: false };
	let need = 1;
	let ends = 0;
	for (const c of script.command) {
		if (c.key === 'dialogYesNo') need++;
		else if (c.key === 'branchRandom') need += c.data[1];
		else if (c.key === 'branchCharacters') need += 14;
		else if (c.key === 'end' && ++ends === need) {
			let reach: number = c.range.end;
			while (reach < size && script.data[reach] === 0xff) reach++;
			return { tailBytes: size - reach, missingSegments: false };
		}
	}
	return { tailBytes: 0, missingSegments: true };
}

/** Trigger and NPC scripts share the 'trigger' encoding: conditions, then $FF + event. */
function readBlockScript(arr: any, i: number): ScriptFacts {
	const script = arr.item(i);
	const f: ScriptFacts = {
		id: i,
		fileOffset: arr.range.begin + script.range.begin,
		size: script.range.end - script.range.begin,
		blocks: [],
		dialogs: []
	};
	let conditions: Condition[] = [];
	for (const c of script.command) {
		if (c.encoding === 'npcDialog') {
			f.dialogs.push(v(c, 'dialog'));
			continue;
		}
		switch (c.key) {
			case 'switch':
				conditions.push({ kind: 'switch', id: v(c, 'switch'), state: v(c, 'onOff') ? 'OFF' : 'ON' });
				break;
			case 'direction':
				conditions.push({ kind: 'direction', direction: v(c, 'direction') });
				break;
			case 'button':
				conditions.push({ kind: 'button' });
				break;
			case 'bool1':
			case 'bool2':
				conditions.push({ kind: 'ram', op: c.key, ram: v(c, 'ram'), value: v(c, 'mask') });
				break;
			case 'compare1':
			case 'compare2':
				conditions.push({ kind: 'ram', op: `${c.key}:${v(c, 'compare')}`, ram: v(c, 'ram'), value: v(c, 'value') });
				break;
			case 'jumpEvent':
				f.blocks.push({ conditions, event: v(c, 'event') });
				conditions = [];
				break;
		}
	}
	return f;
}

function readMap(rom: any, i: number): MapFacts {
	const p = rom.mapProperties.item(i);
	const list = (arr: any) => {
		const a = arr?.item(i);
		if (!a || !a.arrayLength) return [];
		return Array.from({ length: a.arrayLength }, (_, k) => a.item(k));
	};
	return {
		id: i,
		title: v(p, 'title'),
		song: v(p, 'song'),
		tileset: v(p, 'tileset'),
		battleGroup: rom.mapBattleGroups?.item(i)?.value ?? 0,
		battleProbability: rom.mapBattleProbability?.item(i)?.value ?? 0,
		eventTriggers: list(rom.eventTriggers).map((t) => ({ trigger: v(t, 'event'), x: v(t, 'x'), y: v(t, 'y') })),
		entrances: list(rom.entranceTriggers).map((e) => ({
			x: v(e, 'x'),
			y: v(e, 'y'),
			destMap: v(e, 'map'),
			// Exits to the world maps (0-4) use full 8-bit coordinates and no direction;
			// other maps pack direction into the top bits of the Y byte.
			destX: v(e, 'map') < 5 ? v(e, 'xDestWorld') : v(e, 'xDest'),
			destY: v(e, 'map') < 5 ? v(e, 'yDestWorld') : v(e, 'yDest'),
			direction: v(e, 'map') < 5 ? null : v(e, 'direction')
		})),
		npcs: list(rom.npcProperties).map((n) => ({
			script: v(n, 'event'),
			x: v(n, 'x'),
			y: v(n, 'y'),
			graphics: v(n, 'graphics')
		})),
		treasures: list(rom.treasureProperties).map((t) => ({ x: v(t, 'x'), y: v(t, 'y') }))
	};
}

export function crawl(rom: any): Facts {
	const events = Array.from({ length: rom.eventScript.arrayLength }, (_, i) => readEvent(rom, i));
	const triggers = Array.from({ length: rom.triggerScript.arrayLength }, (_, i) =>
		readBlockScript(rom.triggerScript, i)
	);
	const npcScripts = Array.from({ length: rom.npcScript.arrayLength }, (_, i) =>
		readBlockScript(rom.npcScript, i)
	);
	const maps = Array.from({ length: rom.mapProperties.arrayLength }, (_, i) => readMap(rom, i));

	const facts: Facts = {
		events,
		triggers,
		npcScripts,
		maps,
		switchSetters: new Map(),
		switchCheckers: new Map(),
		npcSwitchSetters: new Map(),
		callers: new Map(),
		triggerPlacements: new Map(),
		npcPlacements: new Map(),
		eventRunBy: new Map(),
		dialogShownBy: new Map(),
		mapEntrancesTo: new Map(),
		mapReachedBy: new Map()
	};

	for (const e of events) {
		for (const s of e.switchSets) push(facts.switchSetters, s.id, { event: e.id, state: s.state });
		for (const s of e.npcSwitchSets) push(facts.npcSwitchSetters, s.id, { event: e.id, state: s.state });
		for (const c of e.calls) push(facts.callers, c, e.id);
		for (const r of e.dialogRefs) if (r.kind !== 'npc') push(facts.dialogShownBy, r.id, { kind: 'event' as const, id: e.id });
		for (const m of new Set(e.mapChanges)) push(facts.mapReachedBy, m, e.id);
	}
	for (const s of npcScripts) for (const d of new Set(s.dialogs)) push(facts.dialogShownBy, d, { kind: 'npc' as const, id: s.id });
	const scan = (kind: 'trigger' | 'npc', scripts: ScriptFacts[]) => {
		for (const s of scripts) {
			for (const b of s.blocks) {
				push(facts.eventRunBy, b.event, { kind, id: s.id });
				for (const c of b.conditions) {
					if (c.kind === 'switch') push(facts.switchCheckers, c.id, { kind, id: s.id, state: c.state });
				}
			}
		}
	};
	scan('trigger', triggers);
	scan('npc', npcScripts);
	for (const m of maps) {
		for (const t of m.eventTriggers) push(facts.triggerPlacements, t.trigger, { map: m.id, x: t.x, y: t.y });
		for (const n of m.npcs) push(facts.npcPlacements, n.script, { map: m.id, x: n.x, y: n.y });
		for (const e of m.entrances) push(facts.mapEntrancesTo, e.destMap, { map: m.id, x: e.x, y: e.y });
	}
	return facts;
}
