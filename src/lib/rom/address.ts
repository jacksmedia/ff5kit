// SNES address <-> file offset conversion, plus the text the address tooltip shows.
//
// A SNES cartridge doesn't appear to the CPU as one flat file. The 65816 sees a 24-bit
// address space (bank:offset, e.g. $C8:49DC), and the cartridge's wiring (the "map mode")
// decides which ROM byte answers at each address.
//
// HiROM (FF5, FF6): every 64 KB bank is 64 KB of ROM. Banks $C0-$FF hold the whole ROM
// in order, so file offset = address - $C00000. The same bytes also show up at
// $40-$7D (full banks) and at $80-$BF / $00-$3F (upper half, $8000-$FFFF, only).
// Code often reads data through those mirrors, so a pointer in a disassembly may not
// start with $C0-$FF even though it points at the same byte.
//
// LoROM (FF4, FFMQ): only the upper 32 KB of each bank ($8000-$FFFF) is ROM, so each
// bank holds 32 KB and the file offset is ((bank & $7F) << 15) | (offset & $7FFF).

export type MapMode = 'hiROM' | 'loROM';

export interface AddressInfo {
	/** Byte position in the (headerless) ROM file. */
	fileOffset: number;
	/** Canonical CPU address: $C0-$FF banks for HiROM, $80-$FF:8000+ for LoROM. */
	snes: number;
	/** Other CPU addresses that read the same byte. */
	mirrors: number[];
	mode: MapMode;
}

/** CPU address -> file offset. Returns null if the address isn't ROM in this map mode. */
export function snesToFile(address: number, mode: MapMode): number | null {
	const bank = (address >> 16) & 0xff;
	const offset = address & 0xffff;
	if (mode === 'hiROM') {
		if (bank >= 0xc0) return address - 0xc00000;
		if (bank >= 0x40 && bank <= 0x7d) return address - 0x400000;
		// $00-$3F and $80-$BF: only $8000-$FFFF is ROM.
		if ((bank <= 0x3f || (bank >= 0x80 && bank <= 0xbf)) && offset >= 0x8000) {
			return ((bank & 0x3f) << 16) | offset;
		}
		return null;
	}
	// loROM
	if (bank === 0x7e || bank === 0x7f) return null; // WRAM
	if (offset < 0x8000) return null;
	return ((bank & 0x7f) << 15) | (offset & 0x7fff);
}

/** File offset -> canonical CPU address. */
export function fileToSnes(fileOffset: number, mode: MapMode): number {
	if (mode === 'hiROM') return fileOffset + 0xc00000;
	return 0x800000 | ((fileOffset << 1) & 0x7f0000) | (fileOffset & 0x7fff) | 0x8000;
}

export function addressInfo(fileOffset: number, mode: MapMode): AddressInfo {
	const snes = fileToSnes(fileOffset, mode);
	const mirrors: number[] = [];
	if (mode === 'hiROM') {
		const bank = (snes >> 16) & 0xff;
		const offset = snes & 0xffff;
		if (bank <= 0xfd) mirrors.push(snes - 0x800000); // $40-$7D ($7E/$7F are WRAM)
		if (offset >= 0x8000) {
			mirrors.push(snes - 0x400000); // $80-$BF, upper half only
			mirrors.push(snes - 0xc00000); // $00-$3F, upper half only
		}
	} else {
		mirrors.push(snes & 0x7fffff); // $00-$7D mirror of $80-$FF
	}
	return { fileOffset, snes, mirrors, mode };
}

/** $C8:49DC */
export function formatSnes(address: number): string {
	const bank = ((address >> 16) & 0xff).toString(16).toUpperCase().padStart(2, '0');
	const offset = (address & 0xffff).toString(16).toUpperCase().padStart(4, '0');
	return `$${bank}:${offset}`;
}

/** 0x0849DC */
export function formatFile(offset: number): string {
	return `0x${offset.toString(16).toUpperCase().padStart(6, '0')}`;
}

/**
 * Parse what a person might paste: "$C8:49DC", "C849DC", "$C849DC", "0x0849DC".
 * A "0x" prefix means a file offset; anything else is read as a CPU address.
 */
export function parseAddress(
	text: string,
	mode: MapMode
): { fileOffset: number; snes: number } | null {
	const t = text.trim().replace(/[\s_]/g, '');
	if (/^0x[0-9a-f]+$/i.test(t)) {
		const fileOffset = parseInt(t.slice(2), 16);
		return { fileOffset, snes: fileToSnes(fileOffset, mode) };
	}
	const m = /^\$?([0-9a-f]{1,2}):?([0-9a-f]{4})$/i.exec(t);
	if (!m) return null;
	const snes = (parseInt(m[1], 16) << 16) | parseInt(m[2], 16);
	const fileOffset = snesToFile(snes, mode);
	return fileOffset === null ? null : { fileOffset, snes };
}
