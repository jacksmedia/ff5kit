// Hack table overrides: find tables a hack moved, and code a hack hooked.
//
// anchors.json lists the places in RPGe's code that read a table through a 24-bit address
// (scripts/build-anchors.mjs). In a hack, each site is one of:
// - unchanged: context and operand match RPGe;
// - moved: the context matches but the operand points somewhere else, so the hack moved
//   the table and patched the code to follow;
// - hooked: the code around the site changed (a JML/JSL into new code, NOPs), so how the
//   game reaches that table is the hack's own business and the definition may miss data.
// A move is applied only when every site of the table agrees on the new address and none
// of them was hooked.
/* eslint-disable @typescript-eslint/no-explicit-any */

import anchorFile from './anchors.json' with { type: 'json' };

export interface Anchor {
	table: string;
	part: 'range' | 'pointerTable';
	addr: number;
	site: number;
	before: string;
	after: string;
}

export interface Relocation {
	table: string;
	part: 'range' | 'pointerTable';
	from: number;
	to: number;
	sites: number;
	/** Set when the change was applied to the definition before decoding. */
	applied: boolean;
	/** Why it wasn't applied, when it wasn't. */
	reason?: string;
}

export interface Hook {
	table: string;
	part: 'range' | 'pointerTable';
	/** File offsets of the sites whose code changed. */
	sites: number[];
}

export interface RelocationReport {
	relocations: Relocation[];
	hooks: Hook[];
	/** Sites whose code changed but whose table also has unchanged or moved sites. */
	conflicts: { table: string; part: string; addresses: number[] }[];
}

const ANCHORS = anchorFile.anchors as Anchor[];

function bytesEqual(data: Uint8Array, at: number, hex: string): boolean {
	if (at < 0 || at + hex.length / 2 > data.length) return false;
	for (let i = 0; i < hex.length / 2; i++) {
		if (data[at + i] !== parseInt(hex.slice(i * 2, i * 2 + 2), 16)) return false;
	}
	return true;
}

/** data: the ROM without a copier header. */
export function detectRelocations(data: Uint8Array, anchors: Anchor[] = ANCHORS): RelocationReport {
	type Seen = { table: string; part: Anchor['part']; from: number; to: Map<number, number>; hooked: number[] };
	const byTable = new Map<string, Seen>();
	for (const a of anchors) {
		const key = `${a.table}.${a.part}`;
		let seen = byTable.get(key);
		if (!seen) {
			seen = { table: a.table, part: a.part, from: a.addr, to: new Map(), hooked: [] };
			byTable.set(key, seen);
		}
		const beforeLen = a.before.length / 2;
		const start = a.site - (beforeLen - 1);
		if (!bytesEqual(data, start, a.before) || !bytesEqual(data, a.site + 4, a.after)) {
			seen.hooked.push(a.site);
			continue;
		}
		const addr = data[a.site + 1] | (data[a.site + 2] << 8) | (data[a.site + 3] << 16);
		seen.to.set(addr, (seen.to.get(addr) ?? 0) + 1);
	}

	const report: RelocationReport = { relocations: [], hooks: [], conflicts: [] };
	for (const s of byTable.values()) {
		const targets = [...s.to.keys()];
		if (targets.length > 1) {
			report.conflicts.push({ table: s.table, part: s.part, addresses: targets });
		} else if (targets.length === 1 && targets[0] !== s.from) {
			report.relocations.push({
				table: s.table,
				part: s.part,
				from: s.from,
				to: targets[0],
				sites: s.to.get(targets[0])!,
				applied: false,
				// Some of the code that reads this table was rewritten. The patched operands may
				// belong to the hack's new code rather than a moved copy of the table.
				reason: s.hooked.length ? `${s.hooked.length} other site(s) hooked` : undefined
			});
		}
		if (s.hooked.length) report.hooks.push({ table: s.table, part: s.part, sites: s.hooked });
	}
	return report;
}

const hex6 = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(6, '0');

/**
 * Shift each moved table's range in a (cloned) definition, keeping its size. Only pointer
 * tables and pointer-addressed data are followed. Returns the relocations with `applied`
 * and `reason` filled in.
 */
export function applyRelocations(def: any, relocations: Relocation[], romSize: number): Relocation[] {
	return relocations.map((r) => {
		if (r.reason) return r;
		const array = def.assembly?.[r.table];
		// A fixed-size table (names, stats) found at a new address may also have a new entry
		// size or text encoding: FF5 GBA script ports move monster names to $D0:5C00 with
		// 8-byte entries. Reading it with RPGe's layout would show garbage, so report only.
		if (r.part === 'range' && !array?.pointerTable) {
			return { ...r, reason: 'fixed-size entries; the size or text encoding may have changed too' };
		}
		const node = r.part === 'range' ? array : array?.pointerTable;
		const range: unknown = node?.range;
		if (typeof range !== 'string' || !range.includes('-')) return { ...r, reason: 'no range in the definition' };
		const [b, e] = range.split('-').map((x) => parseInt(x, 16));
		const delta = r.to - b;
		// HiROM: $C0:0000 is file offset 0.
		const fileEnd = e + delta - 0xc00000;
		if (r.to < 0xc00000 || fileEnd > romSize) return { ...r, reason: 'new address is outside the ROM' };
		node.range = `${hex6(b + delta)}-${hex6(e + delta)}`;
		return { ...r, applied: true };
	});
}
