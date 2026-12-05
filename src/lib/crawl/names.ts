// The crawler, part 2: make names from the facts.
//
// A port of the naming rules in ffv-decomp/analysis-tools (name_events.py,
// improve_event_names.py, name_npc_switches.py, name_event_switches.py,
// enrich_labels.py, inject_string_tables.py). The rules and their priority order are
// the same. What changed:
// - The facts underneath are the corrected ones from facts.ts (trigger/NPC switch checks,
//   mapBackground data, code after the first 'end').
// - $A0 "Show NPC Dialogue" takes a position in the running NPC's dialog list. Python
//   read it as a global dialog id, so all 75 "NPC: ..." event names quoted the wrong text.
// - Event battles are event battle groups (mask $7F). Python mixed in the background byte
//   and looked the result up as a battle formation.
// - Names are built from parts instead of re-parsing earlier names, so there are no
//   "call:[...](Ev.N)" leftovers.
// - The human-authored names (human-names.json) win wherever they exist.
//
// Every name carries a tier saying which rule produced it and a short reason.
/* eslint-disable @typescript-eslint/no-explicit-any */

import type { EventFacts, Facts } from './facts.ts';
import { makeDialogReader, snippet } from './text.ts';

export interface HumanNames {
	eventSwitch: Record<string, string>;
	npcSwitch: Record<string, string>;
	eventScript: Record<string, string>;
	triggerScript: Record<string, string>;
}

export interface NameData {
	human: HumanNames;
	/** Short map names by map id (map-names.json). Falls back to the ROM definition's table. */
	mapNames?: Record<string, string>;
	/** Tables a hack moved without them being followed (RomInfo.relocation); their text isn't used. */
	unreliable?: Set<string>;
}

export interface Name {
	/** The full label: "map - desc", or just desc. */
	text: string;
	/** The label without its map prefix. */
	desc: string;
	map?: string;
	/** Which rule made this name. 'human' means a person wrote it. */
	tier: string;
	/** Evidence, in a few words, e.g. "ON setter event 1830 on Tule". */
	why: string;
	/** The dialog the name quotes, when it quotes one (cleaned, not cut). */
	dialog?: string;
}

export interface Names {
	events: (Name | null)[];
	/** NPC scripts. NPC switch n shows or hides NPC n, so these name the NPC switches too. */
	npcs: (Name | null)[];
	eventSwitches: (Name | null)[];
	triggers: (Name | null)[];
	battleGroupsEvent: (Name | null)[];
	battleGroupsRandom: (Name | null)[];
	/** Map names, from map-names.json or the definition's table. */
	maps: Name[];
}

// Thresholds from name_event_switches.py / improve_event_names.py.
const MAX_MAPS_PER_EVENT = 3; // an event placed on more maps than this is a shared subroutine
const GLOBAL_FLAG_THRESHOLD = 5; // a switch set on more maps than this is a game-wide flag
const EVENT_SWITCH_COUNT = 512;

const v = (obj: any, key: string): number => obj?.[key]?.value;

function make(desc: string, tier: string, why: string, map?: string, dialog?: string): Name {
	return { text: map ? `${map} - ${desc}` : desc, desc, map, tier, why, dialog };
}

function unique<T>(list: T[]): T[] {
	return [...new Set(list)];
}

function stringAt(rom: any, table: string, i: number): string | undefined {
	try {
		const s = rom.stringTable[table]?.string?.[i]?.fString?.();
		return typeof s === 'string' && s.trim() ? s.trim() : undefined;
	} catch {
		return undefined;
	}
}

/**
 * A dialog snippet in quotes, without doubling quotes the dialog already has. Quotes inside
 * the text become single quotes: "Obtained 'Corna Jar'!", not "Obtained "Corna Jar"!".
 */
function quote(text: string, max: number): string {
	const inner = text.replace(/^["'\s]+|["\s]+$/g, '').replace(/"/g, "'");
	return `"${snippet(inner, max)}"`;
}

/** Number duplicate auto names "(1)", "(2)", ... in id order. Human names are left alone. */
function dedupe(names: (Name | null)[]) {
	const count = new Map<string, number>();
	for (const n of names) if (n && n.tier !== 'human') count.set(n.text, (count.get(n.text) ?? 0) + 1);
	const seen = new Map<string, number>();
	for (const n of names) {
		if (!n || n.tier === 'human' || (count.get(n.text) ?? 0) < 2) continue;
		const k = (seen.get(n.text) ?? 0) + 1;
		seen.set(n.text, k);
		n.text = `${n.text} (${k})`;
	}
}

export function nameAll(rom: any, facts: Facts, data: NameData): Names {
	const { human } = data;
	const readDialog = makeDialogReader(rom);
	const dialog = (id: number) => (data.unreliable?.has('dialog') ? null : readDialog(id));
	const mapName = (id: number) =>
		data.mapNames?.[id] ?? stringAt(rom, 'mapProperties', id)?.replace(/^\*+/, '') ?? `Map ${id}`;

	// ---- where things run ----
	const placementMaps = (kind: 'trigger' | 'npc', id: number) =>
		(kind === 'trigger' ? facts.triggerPlacements : facts.npcPlacements).get(id)?.map((p) => mapName(p.map)) ?? [];
	const eventMapsCache = new Map<number, string[]>();
	/** Names of the maps an event runs on, through the trigger and NPC scripts that run it. */
	const eventMaps = (e: number): string[] => {
		let maps = eventMapsCache.get(e);
		if (!maps) {
			maps = unique((facts.eventRunBy.get(e) ?? []).flatMap((r) => placementMaps(r.kind, r.id))).sort();
			eventMapsCache.set(e, maps);
		}
		return maps;
	};
	/** The map to put in front of an event's name, if it runs on few enough maps to say. */
	const localMap = (e: number) => {
		const maps = eventMaps(e);
		return maps.length >= 1 && maps.length <= MAX_MAPS_PER_EVENT ? maps[0] : undefined;
	};
	const npcRunners = (e: number) => (facts.eventRunBy.get(e) ?? []).filter((r) => r.kind === 'npc').map((r) => r.id);

	// ---- battles ----
	const monsterName = (id: number) => {
		if (data.unreliable?.has('monsterName')) return `Monster ${id}`;
		try {
			return String(rom.monsterName.item(id).text ?? '').trim() || `Monster ${id}`;
		} catch {
			return `Monster ${id}`;
		}
	};
	const formationMonsters = (fid: number): string[] => {
		const b = rom.battleProperties?.item(fid);
		if (!b) return [];
		const boss = (v(b, 'flags') & 0x20) !== 0;
		const out: string[] = [];
		for (let n = 1; n <= 8; n++) {
			if (!v(b, `monster${n}Present`)) continue;
			let id = boss ? v(b, `monster${n}Boss`) : v(b, `monster${n}`);
			if (boss && id < 0x100) id += 0x100;
			const name = monsterName(id);
			if (!out.includes(name)) out.push(name);
		}
		return out;
	};
	const groupFormations = (arr: any, g: number, n: number) =>
		Array.from({ length: n }, (_, k) => v(arr?.item(g), `battle${k + 1}`) ?? 0);
	const monsterList = (monsters: string[], max: number) =>
		monsters.slice(0, max).join('/') + (monsters.length > max ? '/…' : '');
	/** "Goblin/Killer Bee", or "A / B" when the group's two formations differ. */
	const eventGroupMonsters = (g: number): string | null => {
		const [f1, f2] = groupFormations(rom.battleGroupEvent, g, 2);
		if (!f1 && !f2) return null;
		const m1 = formationMonsters(f1);
		const m2 = formationMonsters(f2);
		if (m1.join('/') === m2.join('/')) return m1.length ? monsterList(m1, 3) : null;
		return `${m1.length ? monsterList(m1, 2) : '?'} / ${m2.length ? monsterList(m2, 2) : '?'}`;
	};

	// ---- events ----
	type Found = { text: string; yesNo: boolean; why: string };
	/** First dialog an event shows. NPC dialog positions resolve through the NPCs that run it. */
	const findDialog = (e: EventFacts, runners: number[]): Found | null => {
		for (const ref of e.dialogRefs) {
			if (ref.kind !== 'npc') {
				const text = dialog(ref.id);
				if (text) return { text, yesNo: ref.kind === 'yesNo', why: `dialog ${ref.id}` };
				continue;
			}
			// Generic events like "NPC Dialog 1" run for hundreds of NPCs. Only name from the
			// NPC list when every NPC that runs this event would show the same dialog.
			const ids = unique(runners.map((n) => facts.npcScripts[n]?.dialogs[ref.id - 1]).filter((d) => d !== undefined));
			if (ids.length === 1) {
				const text = dialog(ids[0]);
				const who = runners.length === 1 ? `NPC ${runners[0]}` : `${runners.length} NPCs`;
				if (text) return { text, yesNo: false, why: `${who}, own dialog #${ref.id} (dialog ${ids[0]})` };
			}
		}
		return null;
	};

	const events: (Name | null)[] = facts.events.map((e) => {
		const runners = npcRunners(e.id);
		const d = findDialog(e, runners);
		const h = human.eventScript[e.id];
		// Human names keep the dialog as evidence: switch names are built from it.
		if (h) return make(h, 'human', 'written by hand', undefined, d?.text);
		if (e.size <= 1) return null;

		if (d) {
			const desc = quote(d.text, 40) + (d.yesNo ? ' (Y/N)' : '');
			return make(desc, d.why.startsWith('dialog') ? 'dialog' : 'npc-dialog', d.why, undefined, d.text);
		}
		for (const sub of e.calls) {
			const sd = facts.events[sub] ? findDialog(facts.events[sub], runners) : null;
			if (sd) {
				const desc = quote(sd.text, 40) + (sd.yesNo ? ' (Y/N)' : '');
				return make(desc, 'call-dialog', `${sd.why}, in called event ${sub}`, localMap(e.id), sd.text);
			}
		}
		if (e.shops.length) {
			const id = e.shops[0];
			return make(stringAt(rom, 'shopProperties', id) ?? `Shop ${id}`, 'shop', `opens shop ${id}`);
		}
		if (e.inns.length) {
			return make(`Inn (${(e.inns[0] + 1) * 10} gil)`, 'inn', 'inn', localMap(e.id));
		}
		if (e.mapChanges.length) {
			const dest = e.mapChanges[0];
			const here = localMap(e.id);
			const desc = mapName(dest) === here ? 'moves within map' : `to ${mapName(dest)}`;
			return make(desc, 'map-change', `changes map to ${dest}`, here);
		}
		return null; // content descriptions come in a second pass, once callees have names
	});

	const CALLEE_TIERS = new Set(['human', 'dialog', 'npc-dialog', 'shop']);
	const calleeLabel = (sub: number) => {
		const n = events[sub];
		return n && CALLEE_TIERS.has(n.tier) ? snippet(n.desc, 30) : `Ev.${sub}`;
	};
	const FEATURE_WORDS: Record<string, string> = {
		item: 'item',
		objects: 'moves objects',
		party: 'moves party',
		sound: 'sound',
		fade: 'fade',
		tiles: 'changes map tiles',
		battleSwitch: 'battle switch'
	};
	const FEATURE_ORDER = ['item', 'objects', 'party', 'tiles', 'sound', 'fade'];
	for (const e of facts.events) {
		if (events[e.id] || e.size <= 1) continue;
		const parts: string[] = [];
		if (e.battles.length) parts.push(`battle: ${eventGroupMonsters(e.battles[0]) ?? `group ${e.battles[0]}`}`);
		if (e.cutscenes.length) parts.push(`cutscene ${e.cutscenes[0]}`);
		for (const c of e.calls.slice(0, 2)) parts.push(`calls ${calleeLabel(c)}`);
		for (const f of FEATURE_ORDER) if (e.features.includes(f as any)) parts.push(FEATURE_WORDS[f]);
		if (e.switchSets.length) parts.push('event switches');
		if (e.features.includes('battleSwitch')) parts.push(FEATURE_WORDS.battleSwitch);
		if (e.npcSwitchSets.length) parts.push('NPC switches');
		if (parts.length) events[e.id] = make(parts.slice(0, 4).join(', '), 'content', 'what the script does', localMap(e.id));
	}

	// ---- NPCs (and so NPC switches) ----
	const DIALOG_TIERS = new Set(['dialog', 'npc-dialog', 'call-dialog']);
	/** The most informative name among some events: dialog names first. */
	const bestEvent = (ids: number[]): { id: number; name: Name } | null => {
		let best: { id: number; name: Name } | null = null;
		for (const id of ids) {
			const name = events[id];
			if (!id || !name) continue;
			if (DIALOG_TIERS.has(name.tier)) return { id, name };
			best ??= { id, name };
		}
		return best;
	};

	const npcs: (Name | null)[] = facts.npcScripts.map((s) => {
		const h = human.npcSwitch[s.id];
		if (h) return make(h, 'human', 'written by hand');
		const placements = facts.npcPlacements.get(s.id) ?? [];
		const map = placements.length ? mapName(placements[0].map) : undefined;
		const dialogId = s.dialogs[0];
		const text = dialogId !== undefined ? dialog(dialogId) : null;
		const evIds = s.blocks.map((b) => b.event);

		if (map && text) return make(quote(text, 35), 'map+dialog', `placed on map ${placements[0].map}, dialog ${dialogId}`, map, text);
		if (map) {
			const best = bestEvent(evIds);
			if (best) {
				const desc = best.name.map === map ? best.name.desc : best.name.text;
				return make(snippet(desc, 40), 'map+event', `runs event ${best.id}`, map, best.name.dialog);
			}
			return make('NPC', 'map-only', `placed on map ${placements[0].map}`, map);
		}
		if (text) return make(quote(text, 40), 'dialog-only', `dialog ${dialogId}, not placed on any map`, undefined, text);
		const best = bestEvent(evIds);
		if (best) return make(`runs ${snippet(best.name.text, 45)}`, 'event-only', `runs event ${best.id}`, undefined, best.name.dialog);
		const first = evIds.find((id) => id !== 0);
		if (first !== undefined) return make(`runs Ev.${first}`, 'event-only', `runs event ${first}`);
		return null;
	});

	// ---- event switches ----
	const eventSwitches: (Name | null)[] = Array.from({ length: EVENT_SWITCH_COUNT }, (_, id) => {
		const h = human.eventSwitch[id];
		if (h) return make(h, 'human', 'written by hand');

		const setters = facts.switchSetters.get(id) ?? [];
		const checks = facts.switchCheckers.get(id) ?? [];
		const triggerChecks = checks.filter((c) => c.kind === 'trigger');
		const npcChecks = checks.filter((c) => c.kind === 'npc');
		const onSetters = setters.filter((s) => s.state === 'ON');
		const offSetters = setters.filter((s) => s.state === 'OFF');

		// Where it is set (most trusted). Shared subroutines are skipped, and mark the switch
		// so checker locations aren't trusted either.
		let subroutine = false;
		const setterMaps: string[] = [];
		for (const s of onSetters) {
			const maps = eventMaps(s.event);
			if (maps.length > MAX_MAPS_PER_EVENT) {
				subroutine = true;
				continue;
			}
			for (const m of maps) if (!setterMaps.includes(m)) setterMaps.push(m);
		}
		// Where it is checked.
		const checkerMaps = unique([
			...triggerChecks.flatMap((c) => placementMaps('trigger', c.id).slice(0, 5)),
			...unique(npcChecks.map((c) => placementMaps('npc', c.id)[0]).filter(Boolean) as string[]).sort()
		]);
		const singleChecker = !subroutine && checkerMaps.length === 1 ? checkerMaps[0] : undefined;
		const isGlobal = setterMaps.length > GLOBAL_FLAG_THRESHOLD;

		// A setter's own dialog is better evidence than dialog from a subroutine it calls.
		const setterDialogs = setters
			.map((s) => {
				const n = events[s.event];
				if (!n?.dialog || n.dialog.length <= 3) return null;
				const maps = eventMaps(s.event);
				const map = maps.length && maps.length <= MAX_MAPS_PER_EVENT ? maps[0] : undefined;
				return { ...s, dialog: n.dialog, map, called: n.tier === 'call-dialog' };
			})
			.filter((x) => x !== null)
			.sort((x, y) => Number(x.called) - Number(y.called));
		const onDialogs = setterDialogs.filter((d) => d.state === 'ON');

		if (onDialogs.length) {
			const withMap = onDialogs.find((d) => d.map);
			if (isGlobal) {
				const d = withMap ?? onDialogs[0];
				return make(quote(d.dialog, 45), 'global-dialog', `set on ${setterMaps.length} maps; dialog from event ${d.event}`, undefined, d.dialog);
			}
			if (withMap) {
				const tier = onSetters.length === 1 ? 'setter-dialog' : 'setter-dialog+map';
				return make(quote(withMap.dialog, 35), tier, `set ON by event ${withMap.event} on ${withMap.map}`, withMap.map, withMap.dialog);
			}
			const d = onDialogs[0];
			if (singleChecker) {
				return make(quote(d.dialog, 35), 'setter-dialog+map', `set ON by event ${d.event}; checked only on ${singleChecker}`, singleChecker, d.dialog);
			}
			return make(`Ev.${d.event}: ${quote(d.dialog, 35)}`, 'setter-dialog', `set ON by event ${d.event}; no reliable map`, undefined, d.dialog);
		}

		const gated = npcChecks.map((c) => ({ id: c.id, name: npcs[c.id] })).filter((x) => x.name && x.name.tier !== 'map-only');
		if (gated.length) {
			return make(`${gated[0].name!.text} (gated)`, 'npc-gated', `checked by NPC ${gated[0].id}`);
		}

		const eventDesc = (e: number) => {
			const n = events[e];
			return n && ['content', 'map-change', 'inn', 'shop'].includes(n.tier) ? n.desc : `Ev.${e}`;
		};
		if (onSetters.length && setterMaps.length) {
			const e = onSetters[0].event;
			if (isGlobal) {
				const n = events[e];
				const desc = n ? `Ev.${e}: ${snippet(n.text, 40)}` : `set by Ev.${e}`;
				return make(desc, 'global-nodialog', `set on ${setterMaps.length} maps`);
			}
			return make(eventDesc(e), 'setter+map', `set ON by event ${e} on ${setterMaps[0]}`, setterMaps[0]);
		}
		if (onSetters.length && singleChecker) {
			const e = onSetters[0].event;
			return make(eventDesc(e), 'setter+map', `set ON by event ${e}; checked only on ${singleChecker}`, singleChecker);
		}
		if (onSetters.length) {
			const e = onSetters[0].event;
			const n = events[e];
			return make(n ? `Ev.${e}: ${snippet(n.text, 40)}` : `set by Ev.${e}`, 'setter-only', `set ON by event ${e}`);
		}
		if (checkerMaps.length) {
			const where = checkerMaps.length === 1 ? checkerMaps[0] : `${checkerMaps[0]} / ${checkerMaps[1]}`;
			return make('progress flag', 'map-only', `never set ON; checked on ${checkerMaps.slice(0, 3).join(', ')}`, where);
		}
		if (offSetters.length) {
			return make(`cleared by Ev.${offSetters[0].event}`, 'clear-only', `${offSetters.length} event(s) turn it OFF, none ON`);
		}
		if (triggerChecks.length) {
			const maps = placementMaps('trigger', triggerChecks[0].id);
			return maps.length
				? make('checked, never set', 'check-only', `checked by trigger ${triggerChecks[0].id}`, maps[0])
				: make(`checked by trigger ${triggerChecks[0].id}`, 'check-only', 'never set by any event');
		}
		if (npcChecks.length) {
			const n = npcs[npcChecks[0].id];
			return make(`checked by ${n ? n.text : `NPC ${npcChecks[0].id}`}`, 'check-only', 'never set by any event');
		}
		return null;
	});

	// ---- trigger scripts ----
	const triggers: (Name | null)[] = facts.triggers.map((t) => {
		const h = human.triggerScript[t.id];
		if (h) return make(h, 'human', 'written by hand');
		if (t.size === 0) return null;
		const placements = facts.triggerPlacements.get(t.id) ?? [];
		const map = placements.length ? mapName(placements[0].map) : undefined;
		const evIds = t.blocks.map((b) => b.event).filter((e) => e !== 0);
		const button = t.blocks.some((b) => b.conditions.some((c) => c.kind === 'button'));
		const A = button ? ' (A)' : '';

		let best: { id: number; desc: string; dialog?: string } | null = null;
		for (const id of evIds) {
			const n = events[id];
			if (!n) continue;
			if (n.dialog && n.dialog.length > 3) {
				best = { id, desc: quote(n.dialog, 40), dialog: n.dialog };
				break;
			}
			best ??= { id, desc: n.map === map ? n.desc : n.text };
		}
		let switchDesc: string | null = null;
		for (const b of t.blocks) {
			const c = b.conditions.find((c) => c.kind === 'switch');
			if (c && c.kind === 'switch') {
				const es = eventSwitches[c.id];
				switchDesc = `if ${es ? snippet(es.desc.replace(/^"|"$/g, ''), 25) : `switch ${c.id}`} ${c.state}`;
				break;
			}
		}

		if (map && best) return make(best.desc + A, 'map+event', `runs event ${best.id}`, map, best.dialog);
		if (map && switchDesc) return make(switchDesc + A, 'map+switch', 'switch condition', map);
		if (map && evIds.length) return make(`Ev.${evIds[0]}${A}`, 'map+event-id', `runs event ${evIds[0]}`, map);
		if (map) return make(button ? 'button trigger' : 'trigger', 'map-only', `placed on map ${placements[0].map}`, map);
		if (best) return make(best.desc, 'event-only', `runs event ${best.id}`, undefined, best.dialog);
		if (switchDesc) return make(switchDesc, 'switch-only', 'switch condition');
		if (evIds.length) return make(`Ev.${evIds[0]}`, 'event-id', `runs event ${evIds[0]}`);
		return null;
	});

	// ---- battle groups ----
	const battleGroupsRandom: (Name | null)[] = Array.from({ length: rom.battleGroupRandom?.arrayLength ?? 0 }, (_, g) => {
		const fids = groupFormations(rom.battleGroupRandom, g, 4);
		if (fids.every((f) => !f)) return null;
		const monsters = unique(fids.flatMap(formationMonsters));
		if (!monsters.length) return null;
		const mapIds = facts.maps.filter((m) => m.battleGroup === g).map((m) => m.id);
		const map = mapIds.length >= 1 && mapIds.length <= 3 ? mapName(mapIds[0]) : undefined;
		return make(monsterList(monsters, 3), map ? 'map+monsters' : 'monsters', `formations ${fids.join(', ')}`, map);
	});

	const groupEvents = new Map<number, number[]>();
	for (const e of facts.events) for (const g of e.battles) groupEvents.set(g, [...(groupEvents.get(g) ?? []), e.id]);
	const battleGroupsEvent: (Name | null)[] = Array.from({ length: rom.battleGroupEvent?.arrayLength ?? 0 }, (_, g) => {
		const monsters = eventGroupMonsters(g);
		if (!monsters) return null;
		const users = groupEvents.get(g) ?? [];
		const user = users.find((e) => localMap(e));
		const map = user !== undefined ? localMap(user) : undefined;
		const why = users.length ? `used by event${users.length > 1 ? 's' : ''} ${users.slice(0, 3).join(', ')}` : 'not used by any event';
		return make(monsters, map ? 'map+monsters' : 'monsters', why, map);
	});

	const maps = facts.maps.map((m) =>
		make(mapName(m.id), 'map-list', data.mapNames?.[m.id] ? 'map name list (map-names.json)' : "definition's map table")
	);
	const names: Names = { events, npcs, eventSwitches, triggers, battleGroupsEvent, battleGroupsRandom, maps };
	for (const [key, list] of Object.entries(names)) if (key !== 'maps') dedupe(list);
	return names;
}
