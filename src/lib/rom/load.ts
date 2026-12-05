// Turns the bytes of a ROM file into a decoded ff6tools ROM object.
//
// Nothing here touches the network except fetching a definition JSON that ships
// with the app. The ROM bytes stay in memory in this browser tab.

import { ROM, ROMObject } from '../ff6tools/ff6tools.js';
import { definitionForCrc, type DefinitionInfo } from './definitions.ts';
import type { MapMode } from './address.ts';
import { applyRelocations, detectRelocations, type RelocationReport } from './relocate.ts';

export interface RomInfo {
	fileName: string;
	fileSize: number;
	/** True if a 512-byte copier header was found and removed. */
	hadHeader: boolean;
	crc32: number;
	/** Matched by CRC. False means a hacked or unknown ROM opened with a fallback definition. */
	exactMatch: boolean;
	definition: DefinitionInfo;
	mode: MapMode;
	/** Size the definition expects, e.g. 0x280000 for RPGe. */
	expectedSize: number;
	/** Internal title from the SNES header at $FFC0 (HiROM). */
	headerTitle: string;
	loadMs: number;
	/**
	 * Hacks only (fallback definition): tables the hack moved, which were followed when
	 * decoding, and table reads the hack's code took over.
	 */
	relocation: RelocationReport | null;
}

export interface LoadedRom {
	// The ff6tools object graph is untyped JavaScript.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	rom: any;
	data: Uint8Array;
	info: RomInfo;
}

export type DefinitionFetcher = (def: DefinitionInfo) => Promise<unknown>;

/** Old copiers (Super Wild Card etc.) put a 512-byte header in front of the ROM. */
export function stripCopierHeader(data: Uint8Array): { data: Uint8Array; hadHeader: boolean } {
	if (data.length % 0x400 === 0x200) return { data: data.slice(0x200), hadHeader: true };
	return { data, hadHeader: false };
}

export function crc32(data: Uint8Array): number {
	return ROM.crc32(data) >>> 0;
}

/** The SNES internal header: 21 ASCII bytes at $FFC0 in the CPU's view of bank $00. */
export function readHeaderTitle(data: Uint8Array, mode: MapMode): string {
	const at = mode === 'hiROM' ? 0xffc0 : 0x7fc0;
	if (data.length < at + 21) return '';
	let s = '';
	for (let i = 0; i < 21; i++) {
		const c = data[at + i];
		s += c >= 0x20 && c < 0x7f ? String.fromCharCode(c) : ' ';
	}
	return s.trim();
}

export async function loadRom(
	fileName: string,
	bytes: Uint8Array,
	fetchDefinition: DefinitionFetcher,
	fallback?: DefinitionInfo
): Promise<LoadedRom> {
	const t0 = performance.now();
	const { data, hadHeader } = stripCopierHeader(bytes);
	const crc = crc32(data);

	const matched = definitionForCrc(crc);
	const definition = matched ?? fallback;
	if (!definition) {
		throw new UnknownRomError(crc);
	}

	// Each load gets a fresh copy: ff6tools writes bookkeeping into the definition object.
	const defJson = structuredClone(await fetchDefinition(definition)) as {
		mode: MapMode;
		length: string;
	};

	// A hack may have moved tables and patched the code to match. Follow it.
	let relocation: RelocationReport | null = null;
	if (!matched) {
		relocation = detectRelocations(data);
		relocation.relocations = applyRelocations(defJson, relocation.relocations, data.length);
	}

	const rom = ROMObject.create(null, defJson);
	rom.disassemble(data);

	return {
		rom,
		data,
		info: {
			fileName,
			fileSize: bytes.length,
			hadHeader,
			crc32: crc,
			exactMatch: Boolean(matched),
			definition,
			mode: defJson.mode,
			expectedSize: Number(defJson.length),
			headerTitle: readHeaderTitle(data, defJson.mode),
			loadMs: Math.round(performance.now() - t0),
			relocation
		}
	};
}

export class UnknownRomError extends Error {
	crc: number;
	constructor(crc: number) {
		super(`No built-in definition matches CRC32 ${crc.toString(16).toUpperCase().padStart(8, '0')}`);
		this.crc = crc;
		this.name = 'UnknownRomError';
	}
}
