// Crawl a loaded ROM and name everything. App entry point; the Node scripts load the JSON
// themselves and call crawl() / nameAll() directly.
/* eslint-disable @typescript-eslint/no-explicit-any */

import { crawl, type Facts } from './facts.ts';
import { nameAll, type Name, type Names } from './names.ts';
import human from './human-names.json' with { type: 'json' };
import mapNames from './map-names.json' with { type: 'json' };

export interface Analysis {
	facts: Facts;
	names: Names;
	ms: number;
	/** Tables a hack moved that the loader didn't follow; text from them isn't trusted. */
	unreliable: Set<string>;
}

/** unreliable: tables a hack moved that the loader didn't follow. */
export function analyze(rom: any, unreliable?: Set<string>): Analysis {
	const t0 = performance.now();
	const facts = crawl(rom);
	const names = nameAll(rom, facts, { human, mapNames: mapNames.maps, unreliable });
	return { facts, names, ms: Math.round(performance.now() - t0), unreliable: unreliable ?? new Set() };
}

export function countNamed(list: (Name | null)[]): number {
	return list.reduce((n, x) => n + (x ? 1 : 0), 0);
}
