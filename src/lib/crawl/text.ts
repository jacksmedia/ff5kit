// Dialog text as one clean line, for building names.
/* eslint-disable @typescript-eslint/no-explicit-any */

const FALLBACK_CHARACTERS = ['Bartz', 'Lenna', 'Galuf', 'Faris', 'Krile'];

/** Default party names from the ROM's own table, so hacks that rename them show their names. */
export function characterNames(rom: any): string[] {
	const names: string[] = [];
	for (let i = 0; i < 5; i++) {
		let name = '';
		try {
			name = String(rom.characterNames?.item(i)?.text ?? '').trim();
		} catch {
			// fall through to the default
		}
		names.push(name || FALLBACK_CHARACTERS[i]);
	}
	return names;
}

/**
 * ff6tools renders dialog with escapes: \n, \char00-\char04 (party members), \wait, \page,
 * \gp / \item / \spell (values filled in at run time).
 */
export function cleanDialog(text: string, characters: string[]): string {
	return text
		.replace(/\\char0(\d)/g, (_, n) => characters[Number(n)] ?? '?')
		.replace(/\\wait\[[^\]]*\]?|\\wait|\\page|\\0/g, ' ')
		.replace(/\\gp/g, '[gil]')
		.replace(/\\item/g, '[item]')
		.replace(/\\spell/g, '[spell]')
		.replace(/\\n/g, ' ')
		.replace(/[‘’]/g, "'")
		.replace(/[“”]/g, '"')
		.replace(/\s+/g, ' ')
		.trim();
}

/** Dialog for reading in full: line and page breaks kept, control codes filled in or dropped. */
export function dialogLines(text: string, characters: string[]): string {
	return text
		.replace(/\\char0(\d)/g, (_, n) => characters[Number(n)] ?? '?')
		.replace(/\\page/g, '\n\n')
		.replace(/\\wait\[[^\]]*\]?|\\wait|\\0/g, '')
		.replace(/\\gp/g, '[gil]')
		.replace(/\\item/g, '[item]')
		.replace(/\\spell/g, '[spell]')
		.replace(/\\n/g, '\n')
		.replace(/[‘’]/g, "'")
		.replace(/[“”]/g, '"')
		.replace(/[ \t]+/g, ' ')
		.replace(/ ?\n ?/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

/** Cut to at most `max` characters, at a word boundary when one is close, and mark the cut. */
export function snippet(text: string, max: number): string {
	if (text.length <= max) return text;
	const cut = text.slice(0, max);
	const space = cut.lastIndexOf(' ');
	return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, '') + '…';
}

export function makeDialogReader(rom: any) {
	const characters = characterNames(rom);
	const cache = new Map<number, string | null>();
	return (id: number): string | null => {
		if (cache.has(id)) return cache.get(id)!;
		let text: string | null = null;
		try {
			if (id >= 0 && id < rom.dialog.arrayLength) text = cleanDialog(String(rom.dialog.item(id).text ?? ''), characters);
		} catch {
			text = null;
		}
		if (text !== null && text.length < 2) text = null;
		cache.set(id, text);
		return text;
	};
}
