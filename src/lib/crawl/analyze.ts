// Crawl a loaded ROM and name everything. App entry point; the Node scripts load the JSON
// themselves and call crawl() / nameAll() directly.
/* eslint-disable @typescript-eslint/no-explicit-any */

import { crawl, type Facts } from './facts.ts';
import { nameAll, type Name, type Names } from './names.ts';
import human from './human-names.json';
import mapNames from './map-names.json';

export interface Analysis {
	facts: Facts;
	names: Names;
	ms: number;
}

export function analyze(rom: any): Analysis {
	const t0 = performance.now();
	const facts = crawl(rom);
	const names = nameAll(rom, facts, { human, mapNames: mapNames.maps });
	return { facts, names, ms: Math.round(performance.now() - t0) };
}

export function countNamed(list: (Name | null)[]): number {
	return list.reduce((n, x) => n + (x ? 1 : 0), 0);
}
