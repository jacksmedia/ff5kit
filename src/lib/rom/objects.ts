// Small typed helpers over the untyped ff6tools object graph.
/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * File offset of item i in a ROM array. Item ranges are relative to the array's own
 * start, which is already a file offset. Checked against the raw event pointer table
 * (event 1407: pointer $C9:A6D9 = 0x0849DC + 0x15CFD).
 */
export function itemFileOffset(array: any, i: number): number {
	return array.range.begin + array.item(i).range.begin;
}

/** Label from a string table, or the table's default ("Event 742") if unnamed. */
export function label(rom: any, table: string, i: number): string {
	const st = rom.stringTable[table];
	const s = st?.string?.[i];
	if (s) return s.fString();
	return st?.defaultString?.replace?.('%i', String(i)) ?? `${table} ${i}`;
}

export interface TableSummary {
	key: string;
	name: string;
	count: number;
	fileOffset: number;
	end: number;
}

/** The arrays this sprint shows on the ROM summary, with where each lives. */
export function summarize(rom: any, keys: string[]): TableSummary[] {
	return keys
		.filter((k) => rom[k])
		.map((k) => {
			const a = rom[k];
			return {
				key: k,
				name: a.name ?? k,
				count: a.arrayLength,
				fileOffset: a.range.begin,
				end: a.range.end
			};
		});
}
