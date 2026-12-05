import { writable } from 'svelte/store';
import { base } from '$app/paths';
import { loadRom, UnknownRomError, type LoadedRom } from '$lib/rom/load.ts';
import { DEFINITIONS, type DefinitionInfo } from '$lib/rom/definitions.ts';
import { analyze, type Analysis } from '$lib/crawl/analyze.ts';
import { labels } from './labels.ts';

export type RomState =
	| { status: 'empty' }
	| { status: 'loading'; fileName: string }
	| { status: 'unknown'; fileName: string; bytes: Uint8Array; crc: number }
	| {
			status: 'ready';
			loaded: LoadedRom;
			/** Crawl + names. Null while it runs, just after the ROM opens. */
			analysis: Analysis | null;
			analysisError?: string;
	  }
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
	// Bumped on every open/close, so a slow crawl can't land on a newer ROM.
	let generation = 0;

	async function open(fileName: string, bytes: Uint8Array, fallback?: DefinitionInfo) {
		const gen = ++generation;
		set({ status: 'loading', fileName });
		// Let the "loading" state paint before the decode blocks the main thread.
		await new Promise((r) => setTimeout(r, 0));
		try {
			const loaded = await loadRom(fileName, bytes, fetchDefinition, fallback);
			if (gen !== generation) return;
			labels.use(loaded.info.definition.key);
			set({ status: 'ready', loaded, analysis: null });
			// Paint the ROM info first; the crawl takes about a second.
			await new Promise((r) => setTimeout(r, 30));
			if (gen !== generation) return;
			try {
				const notFollowed = (loaded.info.relocation?.relocations ?? []).filter((m) => !m.applied).map((m) => m.table);
				const analysis = analyze(loaded.rom, new Set(notFollowed));
				if (gen === generation) set({ status: 'ready', loaded, analysis });
			} catch (e) {
				if (gen === generation) {
					set({ status: 'ready', loaded, analysis: null, analysisError: e instanceof Error ? e.message : String(e) });
				}
			}
		} catch (e) {
			if (gen !== generation) return;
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
			generation++;
			set({ status: 'empty' });
		}
	};
}

export const romStore = createRomStore();
