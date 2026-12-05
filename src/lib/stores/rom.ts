import { writable } from 'svelte/store';
import { base } from '$app/paths';
import { loadRom, UnknownRomError, type LoadedRom } from '$lib/rom/load.ts';
import { DEFINITIONS, type DefinitionInfo } from '$lib/rom/definitions.ts';

export type RomState =
	| { status: 'empty' }
	| { status: 'loading'; fileName: string }
	| { status: 'unknown'; fileName: string; bytes: Uint8Array; crc: number }
	| { status: 'ready'; loaded: LoadedRom }
	| { status: 'error'; fileName: string; message: string };

const definitionCache = new Map<string, Promise<unknown>>();

function fetchDefinition(def: DefinitionInfo): Promise<unknown> {
	let p = definitionCache.get(def.key);
	if (!p) {
		p = fetch(`${base}/${def.url}`).then((r) => {
			if (!r.ok) throw new Error(`Couldn't load definition ${def.url} (${r.status})`);
			return r.json();
		});
		definitionCache.set(def.key, p);
	}
	return p;
}

function createRomStore() {
	const { subscribe, set } = writable<RomState>({ status: 'empty' });

	async function open(fileName: string, bytes: Uint8Array, fallback?: DefinitionInfo) {
		set({ status: 'loading', fileName });
		// Let the "loading" state paint before the decode blocks the main thread.
		await new Promise((r) => setTimeout(r, 0));
		try {
			const loaded = await loadRom(fileName, bytes, fetchDefinition, fallback);
			set({ status: 'ready', loaded });
		} catch (e) {
			if (e instanceof UnknownRomError) {
				set({ status: 'unknown', fileName, bytes, crc: e.crc });
			} else {
				set({ status: 'error', fileName, message: e instanceof Error ? e.message : String(e) });
			}
		}
	}

	return {
		subscribe,
		async openFile(file: File) {
			const bytes = new Uint8Array(await file.arrayBuffer());
			await open(file.name, bytes);
		},
		/** Open a ROM whose CRC matched nothing, using a definition the person picked. */
		openWith(fileName: string, bytes: Uint8Array, def: DefinitionInfo = DEFINITIONS[0]) {
			return open(fileName, bytes, def);
		},
		close() {
			set({ status: 'empty' });
		}
	};
}

export const romStore = createRomStore();
