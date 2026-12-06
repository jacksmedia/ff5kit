// Event scripts as readable steps. Each command becomes a sentence built from the fields the
// ff6tools definition decodes for it, with links to the events, switches, maps, NPCs, dialog
// and battles it names. Commands without a hand-written sentence are rendered from their
// fields, so nothing is skipped.
//
// Branch rules, checked against RPGe's scripts:
// - Yes/No dialog ($F0): Yes carries on in the same segment; No jumps past the next End of
//   Script. Event 137 asks "Are you ready?" and its second segment is "Well, take your time".
// - Random branch ($F1 n): carries on, or jumps to one of the next n segments (n+1 paths;
//   ff6tools reports n+1 as the count).
// - Branch on characters present ($E7): one of the next 15 segments (only the ending uses it).
// - Repeat ($CE count bytes) runs the next `bytes` bytes `count` times; Parallel ($C7 bytes)
//   starts the next `bytes` bytes alongside the commands after them.
/* eslint-disable @typescript-eslint/no-explicit-any */

import type { Kind } from '../entities.ts';
import type { Facts } from '../crawl/facts.ts';

export type Part =
	| string
	| { ref: { kind: Kind; id: number } }
	/** A map object (NPC sprite or party member). The number is resolved at run time. */
	| { object: number }
	/** A value worth setting apart: ON/OFF, Yes/No, counts. */
	| { em: string }
	| { code: string };

export interface Step {
	/** Offset in the script, in bytes. */
	offset: number;
	size: number;
	bytes: number[];
	/** Nesting under Repeat / Parallel. */
	depth: number;
	/** ff6tools' name for the command. */
	name: string;
	category: string;
	parts: Part[];
	/** True when no hand-written sentence exists and the fields were listed instead. */
	generic: boolean;
}

export interface Segment {
	index: number;
	/** Why this segment can run, when something branches to it. */
	reachedBy: Part[] | null;
	steps: Step[];
}

export interface ReadableScript {
	segments: Segment[];
	/** Segments after the last one anything can reach (padding or leftover data). */
	unreachable: Segment[];
}

const DIR = ['up', 'right', 'down', 'left'];

function label(rom: any, p: any): string | null {
	if (!p || typeof p.stringTable !== 'string') return null;
	const table = rom.stringTable[p.stringTable];
	const s = table?.string?.[p.value];
	if (s) return String(s.fString());
	return null;
}

function valid(p: any): boolean {
	return p && !p.invalid && !p.hidden;
}

const hex = (n: number, w = 2) => '$' + n.toString(16).toUpperCase().padStart(w, '0');
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** Whole label in lower case, for labels used mid-sentence ("Move Down" -> "move down"). */
const lower = (s: string) => s.toLowerCase().replace(/(\d)s\)/g, '$1 s)');
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** Every visible field, for commands without a sentence of their own. */
function fields(rom: any, c: any): Part[] {
	const out: Part[] = [];
	for (const key of Object.keys(c.assembly ?? {})) {
		if (key === 'opcode') continue;
		const p = c[key];
		if (!valid(p)) continue;
		const name = p.name ?? key;
		const text = label(rom, p) ?? (p.bool ? (p.value ? 'yes' : 'no') : String(p.value));
		if (out.length) out.push(', ');
		out.push(`${lc(name)} `, { em: text });
	}
	return out;
}

export interface ReadContext {
	rom: any;
	facts: Facts;
	/** The event being read; used to resolve "the running NPC's dialog". */
	eventId: number;
}

function describe(ctx: ReadContext, c: any): { parts: Part[]; generic: boolean } {
	const { rom, facts } = ctx;
	const v = (k: string) => Number(c[k]?.value ?? 0);
	const L = (k: string) => label(rom, c[k]) ?? String(v(k));
	const s = (...parts: Part[]) => ({ parts, generic: false });

	switch (c.key) {
		case 'action':
			return s({ object: v('object') }, ': ', lower(L('action')));
		case 'actionParty':
			return s('Party: ', lower(L('action')));
		case 'wait':
			return s('Wait ', lower(L('duration')));
		case 'waitManual':
			return c.durationSeconds && valid(c.durationSeconds)
				? s('Wait ', plural(v('durationSeconds'), 'second'))
				: s('Wait ', plural(v('durationFrames'), 'frame'), ` (${(v('durationFrames') / 60).toFixed(2)} s)`);
		case 'jumpSub':
			return s('Run event ', { ref: { kind: 'event', id: v('event') } }, ', then come back');
		case 'end':
			return s('End');
		case 'objectPositionAbs':
			return s({ object: v('object') }, `: place at (${v('x')}, ${v('y')}), facing ${DIR[v('direction')] ?? v('direction')}`);
		case 'objectPositionRel':
			return s({ object: v('object') }, `: shift by (${v('x')}, ${v('y')}), facing ${DIR[v('direction')] ?? v('direction')}`);
		case 'dialog':
			return s('Show dialog ', { ref: { kind: 'dialog', id: v('dialog') } });
		case 'dialogYesNo':
			return s('Ask ', { ref: { kind: 'dialog', id: v('dialog') } }, '. ', { em: 'Yes' }, ' carries on below; ', { em: 'No' }, ' jumps to the next segment');
		case 'npcDialog': {
			const n = v('dialog');
			const runners = (facts.eventRunBy.get(ctx.eventId) ?? []).filter((r) => r.kind === 'npc').map((r) => r.id);
			const ids = new Set(runners.map((r) => facts.npcScripts[r]?.dialogs[n - 1]).filter((d) => d !== undefined));
			if (runners.length && ids.size === 1) {
				return s(`Show the talking NPC's dialog #${n}: `, { ref: { kind: 'dialog', id: [...ids][0] as number } });
			}
			return s(`Show the talking NPC's dialog #${n}`, runners.length > 1 ? ` (${runners.length} NPCs run this event, each with its own text)` : '');
		}
		case 'repeat':
			return s(v('repeatType') === 0xcf ? 'Repeat in parallel ' : 'Repeat ', { em: `${v('count')}×` }, `: the next ${plural(v('bytes'), 'byte')}`);
		case 'parallel':
			return s(`Start the next ${plural(v('bytes'), 'byte')} alongside the commands after them`);
		case 'switch':
			return s('Turn event switch ', { ref: { kind: 'switch', id: v('switch') } }, ' ', { em: L('onOff').toUpperCase() });
		case 'npcSwitch': {
			const on = L('onOff') === 'On';
			return s(on ? 'Show NPC ' : 'Hide NPC ', { ref: { kind: 'npc', id: v('switch') } }, ` (NPC switch ${v('switch')} `, { em: on ? 'ON' : 'OFF' }, ')');
		}
		case 'battleSwitch':
			return s(`Turn battle switch ${v('switch')} `, { em: L('onOff').toUpperCase() });
		case 'map': {
			const world = v('map') < 5;
			const at = world ? `(${v('xWorld')}, ${v('yWorld')})` : `(${v('x')}, ${v('y')}), facing ${DIR[v('direction')] ?? v('direction')}`;
			const extras = [L('fade') !== 'Fade Out/In' ? lower(L('fade')) : '', v('mapTitle') ? 'show its title' : '', world && v('vehicle') ? `on ${lc(L('vehicle'))}` : '']
				.filter(Boolean)
				.join(', ');
			return s('Go to map ', { ref: { kind: 'map', id: v('map') } }, ` at ${at}`, extras ? ` (${extras})` : '');
		}
		case 'mapBackground':
			return s(`Redraw map tiles: ${lc(L('layer'))}, ${v('w')}×${v('h')} at `, c.data[0] === 0xf3 ? `(${v('xAbs')}, ${v('yAbs')})` : `(${v('xRel')}, ${v('yRel')}) from the party`);
		case 'battle':
			return s(
				'Battle ',
				{ ref: { kind: 'battle', id: v('battle') } },
				c.data[0] === 0xe2 ? ' (the party can lose)' : c.data[0] === 0xe8 ? ' (ending stats)' : ''
			);
		case 'character':
			return L('addRemove') === 'Remove' ? s('Remove ', { em: L('character') }, ' from the party') : s('Add ', { em: L('character') }, ' to the party');
		case 'inventoryItem':
			return s(`${L('giveTake')} item `, { em: L('item') });
		case 'inventoryGP':
			return s(`${L('giveTake')} `, { em: `${v('gp')} GP` });
		case 'inventoryMagic':
			return s('Give spell ', { em: L('spell') });
		case 'inventoryJob':
			return s('Give job ', { em: L('job') });
		case 'shop':
			return s(`Open shop ${v('shop')}`, label(rom, c.shop) ? ` (${label(rom, c.shop)})` : '');
		case 'inn':
			return s('Offer the inn for ', { em: L('price') });
		case 'song':
			return s('Play song ', { em: L('song') });
		case 'soundEffect':
			return s('Play sound effect ', { em: L('soundEffect') });
		case 'fade':
			return s(`${L('inOut')} (speed ${v('speed')})`);
		case 'fadeStop':
			return s('Stop the fade');
		case 'screenShake':
			return s(`Shake the screen (amplitude ${v('amplitude')})`);
		case 'screenFlash':
			return s(`Flash the screen ${lc(L('color'))}`);
		case 'partyGraphic':
		case 'partyGraphicAlt':
			return s('Party sprite: ', { em: L('graphics') });
		case 'partyUpdate':
			return s('Redraw the party sprite');
		case 'timerStart':
			return s(`Start a timer (${v('duration')}); when it runs out, run event `, { ref: { kind: 'event', id: v('event') } }, v('music') === 0xd7 ? ' (speeds up the music)' : '');
		case 'timerStop':
			return s('Stop the timer');
		case 'branchRandom':
			// ff6tools adds 1 to the byte: count is the number of paths, this one included.
			return s(`Pick one of ${v('count')} paths at random: carry on below, or jump to one of the next `, plural(v('count') - 1, 'segment'));
		case 'branchCharacters':
			return s('Branch on which characters are in the party: one of the next 15 segments');
		case 'special':
			return s('Special: ', { em: L('command') });
		case 'cutscene':
			return s('Show cutscene: ', { em: L('cutscene') });
		case 'characterHP':
		case 'characterMP': {
			const stat = c.key === 'characterHP' ? 'hp' : 'mp';
			return s(`${L('addSubtract')} ${L(stat)} ${stat.toUpperCase()} ${L('addSubtract') === 'Subtract' ? 'from' : 'to'} `, { em: L('character') });
		}
		case 'characterStatus':
			return s(`${L('operation')} status `, { em: L('status') }, ' on ', { em: L('character') });
		case 'ram':
			return s('Change RAM: offset ', { code: hex(v('offset'), 4) }, ' value ', { code: hex(v('ramValue')) });
		case 'mapTitle':
			return s("Show the map's title");
		case 'tutorial':
			return s('Open tutorial: ', { em: L('tutorial') });
		case 'nameChange':
			return s('Open the name change menu');
		case 'miniMap':
			return s('Show the mini-map');
		case 'spcWait':
			return s('Wait for the sound processor');
		case 'spcInterrupt':
			return s(`Sound processor: ${lower(L('interrupt'))} (parameter ${v('parameter2')})`);
		case 'spcResumeSong':
			return s('Resume the suspended song');
		case 'songManual':
			return s('Play song ', { em: L('song') }, ` (volume ${v('absoluteVolumeInitial')} → ${v('absoluteVolumeFinal')} over ${v('envelopeDuration')})`);
		case 'soundEffectManual':
			return s('Play sound effect ', { em: L('soundEffect') }, ` (volume ${v('absoluteVolume')})`);
		case 'scrollSpeed':
			return s('Camera scroll speed: ', { em: lower(L('speed')) });
		case 'screenMask':
			return s(`Set the window mask to ${v('mask')}`);
		case 'screenColor':
			return s(`Tint the screen: ${lower(L('math'))} of ${lower(L('color'))}, ${lower(L('speed'))}, intensity ${v('intensity')}`);
		case 'screenPixelate':
			return s(`Pixelate the screen (speed ${v('speed')})`);
		case 'screenGrayscale':
			return s('Turn the colors grayscale');
		case 'palette':
			return s(`Load palette ${v('palette')} into ${lc(L('vramPalette'))}`);
		case 'vehicleShow':
			return s('Show vehicle ', { em: L('vehicle') }, ' on map ', { ref: { kind: 'map', id: v('map') } }, ` at (${v('x')}, ${v('y')})`);
		case 'vehicleHide':
			return s('Hide vehicle ', { em: L('vehicle') });
		case 'vehicleChange':
			return s('Change vehicle ', { em: L('vehicle') }, ' on map ', { ref: { kind: 'map', id: v('map') } });
		case 'command_7B':
		case 'command_7D':
		case 'command_7F':
		case 'command_EB':
		case 'command_DA':
			return { parts: [`Command ${hex(c.data[0])} (not decoded yet)`, ...(c.data.length > 1 ? [': ', { code: [...c.data.slice(1)].map((b: number) => hex(b)).join(' ') }] : [])], generic: true };
		default:
			return { parts: [c.name, ...(fields(rom, c).length ? [': ', ...fields(rom, c)] : [])], generic: true };
	}
}

/** Read one event script into segments of steps. */
export function readEvent(ctx: ReadContext): ReadableScript {
	const script = ctx.rom.eventScript.item(ctx.eventId);
	const commands: any[] = script?.command ?? [];

	// Split into segments at End of Script.
	const raw: any[][] = [[]];
	for (const c of commands) {
		raw[raw.length - 1].push(c);
		if (c.key === 'end') raw.push([]);
	}
	if (!raw[raw.length - 1].length) raw.pop();

	// Which segments can run, and why. Segment 0 always can.
	const reachedBy = new Map<number, Part[]>();
	let lastReachable = 0;
	raw.forEach((seg, si) => {
		if (si > lastReachable) return;
		for (const c of seg) {
			const v = (k: string) => Number(c[k]?.value ?? 0);
			if (c.key === 'dialogYesNo') {
				const t = si + 1;
				if (!reachedBy.has(t)) reachedBy.set(t, ['If the answer to ', { ref: { kind: 'dialog', id: v('dialog') } }, ' is ', { em: 'No' }]);
				lastReachable = Math.max(lastReachable, t);
			} else if (c.key === 'branchRandom') {
				const paths = v('count'); // byte + 1
				for (let k = 1; k < paths; k++) {
					if (!reachedBy.has(si + k)) reachedBy.set(si + k, [`Random path ${k + 1} of ${paths} from segment ${si + 1}`]);
				}
				lastReachable = Math.max(lastReachable, si + paths - 1);
			} else if (c.key === 'branchCharacters') {
				for (let k = 1; k <= 14; k++) if (!reachedBy.has(si + k)) reachedBy.set(si + k, [`Party combination ${k + 1} of 15`]);
				if (!reachedBy.has(si)) reachedBy.set(si, ['Party combination 1 of 15']);
				lastReachable = Math.max(lastReachable, si + 14);
			}
		}
	});

	const segments: Segment[] = raw.map((seg, si) => {
		const nestEnds: number[] = [];
		const steps: Step[] = seg.map((c) => {
			const offset = c.range.begin;
			while (nestEnds.length && offset >= nestEnds[nestEnds.length - 1]) nestEnds.pop();
			const depth = nestEnds.length;
			const { parts, generic } = describe(ctx, c);
			const step: Step = {
				offset,
				size: c.range.end - c.range.begin,
				bytes: [...(c.data as Uint8Array)],
				depth,
				name: c.name,
				category: c.category ?? '',
				parts,
				generic
			};
			if (c.key === 'repeat' || c.key === 'parallel') nestEnds.push(c.range.end + Number(c.bytes?.value ?? 0));
			return step;
		});
		return { index: si, reachedBy: si === 0 ? null : (reachedBy.get(si) ?? null), steps };
	});

	return {
		segments: segments.slice(0, lastReachable + 1),
		unreachable: segments.slice(lastReachable + 1)
	};
}
