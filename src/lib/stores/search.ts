import { derived } from 'svelte/store';
import { romStore } from './rom.ts';
import { labels } from './labels.ts';
import { buildIndex, type SearchIndex } from '$lib/search/index.ts';

/** The search index for the open ROM, or null until the crawl has finished. */
export const searchIndex = derived<[typeof romStore, typeof labels], SearchIndex | null>([romStore, labels], ([$rom, $labels]) => {
	if ($rom.status !== 'ready' || !$rom.analysis) return null;
	if ($labels.definition !== $rom.loaded.info.definition.key) return null;
	return buildIndex($rom.loaded.rom, $rom.analysis, $labels.labels, $rom.loaded.info.mode);
});
