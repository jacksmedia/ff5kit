// One flat index of everything searchable, rebuilt when a ROM opens or a label changes.
/* eslint-disable @typescript-eslint/no-explicit-any */

import type { Analysis } from '../crawl/analyze.ts';
import type { Name } from '../crawl/names.ts';
import { makeDialogReader, snippet } from '../crawl/text.ts';
import { defaultName, kindFromAlias, KINDS, refKey, type Kind, type Ref } from '../entities.ts';
import type { UserLabel } from '../stores/labels.ts';
import { parseAddress, type MapMode } from '../rom/address.ts';

export interface Entry {
	ref: Ref;
	key: string;
	/** What to call it: your label, else the crawler's name, else "Event 16". */
	title: string;
	/** 'yours' for your labels, 'unnamed' when nothing names it, else the naming tier. */
	tier: string;
	/** The crawler's name, kept when your label replaces it. */
	auto: Name | null;
	user?: UserLabel;
	/** A second line: dialog, map, or what shows a dialog. */
	sub?: string;
	/** Bytes this entity occupies, for address lookups. */
	fileOffset?: number;
	size?: number;
	titleLc: string;
	hay: string;
}

export interface SearchIndex {
	entries: Entry[];
	byKey: Map<string, Entry>;
	mode: MapMode;
	get(ref: Ref): Entry | undefined;
	/** Display name for any ref, even one outside the index. */
	title(ref: Ref): string;
}

export interface Hit {
	entry: Entry;
	score: number;
	/** Why it matched, when that isn't obvious from the title (address hits). */
	note?: string;
}

const norm = (s: string) => s.toLowerCase().replace(/[“”"‘’'`]/g, '').replace(/\s+/g, ' ');

export function buildIndex(rom: any, analysis: Analysis, user: Record<string, UserLabel>, mode: MapMode): SearchIndex {
	const { facts, names } = analysis;
	const readDialog = makeDialogReader(rom);
	const dialog = (id: number) => (analysis.unreliable.has('dialog') ? null : readDialog(id));
	const entries: Entry[] = [];

	const add = (ref: Ref, auto: Name | null, extra: { sub?: string; fileOffset?: number; size?: number; hay?: string; title?: string } = {}) => {
		const key = refKey(ref);
		const u = user[key];
		const title = u?.label ?? extra.title ?? auto?.text ?? defaultName(ref);
		const tier = u?.label ? 'yours' : auto ? auto.tier : extra.title ? 'text' : 'unnamed';
		entries.push({
			ref,
			key,
			title,
			tier,
			auto,
			user: u,
			sub: extra.sub,
			fileOffset: extra.fileOffset,
			size: extra.size,
			titleLc: norm(title),
			hay: norm([title, auto?.text, auto?.dialog, extra.hay, u?.note].filter(Boolean).join(' \u0001 '))
		});
	};

	const mapTitle = (id: number) => names.maps[id]?.text ?? `Map ${id}`;
	const firstMap = (placements: { map: number }[] | undefined) => (placements?.length ? mapTitle(placements[0].map) : undefined);

	for (const e of facts.events) {
		const auto = names.events[e.id];
		const sub = auto?.dialog && !auto.text.includes(snippet(auto.dialog, 20)) ? snippet(auto.dialog, 70) : undefined;
		add({ kind: 'event', id: e.id }, auto, { sub, fileOffset: e.fileOffset, size: e.size });
	}
	for (const t of facts.triggers) {
		add({ kind: 'trigger', id: t.id }, names.triggers[t.id], {
			sub: firstMap(facts.triggerPlacements.get(t.id)),
			fileOffset: t.fileOffset,
			size: t.size
		});
	}
	for (const n of facts.npcScripts) {
		const d = n.dialogs[0] !== undefined ? dialog(n.dialogs[0]) : null;
		add({ kind: 'npc', id: n.id }, names.npcs[n.id], {
			sub: d ? snippet(d, 70) : firstMap(facts.npcPlacements.get(n.id)),
			fileOffset: n.fileOffset,
			size: n.size,
			hay: n.dialogs.map((x) => dialog(x) ?? '').join(' ')
		});
	}
	for (let id = 0; id < names.eventSwitches.length; id++) add({ kind: 'switch', id }, names.eventSwitches[id]);
	for (const m of facts.maps) add({ kind: 'map', id: m.id }, names.maps[m.id]);
	// The battle command masks its operand with $7F: only groups 0-127 can be used.
	for (let id = 0; id < Math.min(128, names.battleGroupsEvent.length); id++) {
		add({ kind: 'battle', id }, names.battleGroupsEvent[id]);
	}
	const dialogCount = rom.dialog?.arrayLength ?? 0;
	for (let id = 0; id < dialogCount; id++) {
		const text = dialog(id);
		if (!text) continue;
		const shown = facts.dialogShownBy.get(id);
		let fileOffset: number | undefined;
		let size: number | undefined;
		try {
			const item = rom.dialog.item(id);
			fileOffset = rom.dialog.range.begin + item.range.begin;
			size = item.range.end - item.range.begin;
		} catch {
			// leave the range unknown
		}
		add({ kind: 'dialog', id }, null, {
			title: snippet(text, 80),
			hay: text,
			sub: shown?.length ? `shown by ${shown.length === 1 ? `${shown[0].kind} ${shown[0].id}` : `${shown.length} scripts`}` : 'not shown by any script found',
			fileOffset,
			size
		});
	}

	const byKey = new Map(entries.map((e) => [e.key, e]));
	return {
		entries,
		byKey,
		mode,
		get: (ref) => byKey.get(refKey(ref)),
		title: (ref) => byKey.get(refKey(ref))?.title ?? defaultName(ref)
	};
}

const KIND_ORDER: Record<Kind, number> = Object.fromEntries(KINDS.map((k, i) => [k, i])) as Record<Kind, number>;

function textScore(e: Entry, q: string, tokens: string[]): number {
	if (!tokens.every((t) => e.hay.includes(t))) return 0;
	let score = 10;
	if (e.titleLc === q) score += 100;
	else if (e.titleLc.startsWith(q)) score += 60;
	else if (e.titleLc.includes(q)) score += 40;
	for (const t of tokens) {
		if (e.titleLc.includes(t)) score += 8;
		if (new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(e.titleLc)) score += 6;
	}
	if (e.tier === 'yours') score += 12;
	if (e.tier === 'human') score += 8;
	if (e.ref.kind === 'dialog') score -= 4; // names first, raw text after
	return score - Math.min(e.title.length, 80) / 40;
}

export function search(index: SearchIndex, query: string, limit = 40): Hit[] {
	const raw = query.trim();
	if (!raw) return [];

	// An address: "$C8:4A39", "C84A39", "0x084A39".
	if (/^(\$|0x)|^[0-9a-f]{2}:?[0-9a-f]{4}$/i.test(raw)) {
		const at = parseAddress(raw, index.mode);
		if (at) {
			const hits: Hit[] = [];
			for (const e of index.entries) {
				if (e.fileOffset === undefined || !e.size) continue;
				if (at.fileOffset >= e.fileOffset && at.fileOffset < e.fileOffset + e.size) {
					const into = at.fileOffset - e.fileOffset;
					hits.push({ entry: e, score: 1000, note: into ? `${into} byte${into === 1 ? '' : 's'} into it` : 'starts here' });
				}
			}
			if (hits.length || raw.startsWith('$') || raw.startsWith('0x')) return hits;
		}
	}

	const words = norm(raw).split(' ');
	const kind = words.length > 1 || /^[a-z]+\d+$/.test(words[0]) ? kindFromAlias(words[0].replace(/\d+$/, '')) : kindFromAlias(words[0]);
	let rest = words;
	if (kind) {
		const glued = /^[a-z]+(\d+)$/.exec(words[0]);
		rest = glued ? [glued[1], ...words.slice(1)] : words.slice(1);
	}
	const pool = kind ? index.entries.filter((e) => e.ref.kind === kind) : index.entries;

	// "event 16", "sw 12", "16"
	if (rest.length === 1 && /^\d+$/.test(rest[0])) {
		const id = Number(rest[0]);
		const exact = pool.filter((e) => e.ref.id === id).sort((a, b) => KIND_ORDER[a.ref.kind] - KIND_ORDER[b.ref.kind]);
		const hits: Hit[] = exact.map((entry) => ({ entry, score: 500 }));
		// A bare number can also be part of a name ("Lv 3", "20480 Gil").
		if (!kind) {
			for (const e of index.entries) {
				if (e.ref.id !== id && e.titleLc.includes(rest[0])) hits.push({ entry: e, score: textScore(e, rest[0], rest) });
			}
		}
		return hits.slice(0, limit);
	}

	// "maps", "switches": list the kind
	if (kind && rest.length === 0) {
		return pool.slice(0, limit).map((entry) => ({ entry, score: 1 }));
	}

	const q = rest.join(' ');
	const hits: Hit[] = [];
	for (const e of pool) {
		const score = textScore(e, q, rest);
		if (score > 0) hits.push({ entry: e, score });
	}
	hits.sort((a, b) => b.score - a.score || KIND_ORDER[a.entry.ref.kind] - KIND_ORDER[b.entry.ref.kind] || a.entry.ref.id - b.entry.ref.id);
	return hits.slice(0, limit);
}
