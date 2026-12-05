// Your own labels and notes, kept in this browser (localStorage), one set per definition.
// Labels are by index, like the definition's own string tables, so a set made on RPGe
// applies to hacks opened with the RPGe definition too.

import { writable, get } from 'svelte/store';
import { parseRefKey, refKey, type Ref } from '../entities.ts';

export interface UserLabel {
	label?: string;
	note?: string;
	/** ISO time of the last change. */
	updated: string;
}

export interface LabelSet {
	definition: string;
	labels: Record<string, UserLabel>;
}

export interface LabelExport {
	format: 'ff5kit-labels';
	version: 1;
	definition: string;
	exported: string;
	labels: Record<string, UserLabel>;
}

const STORAGE_PREFIX = 'ff5kit_labels_';

function load(definition: string): LabelSet {
	try {
		const raw = localStorage.getItem(STORAGE_PREFIX + definition);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (parsed && typeof parsed.labels === 'object') return { definition, labels: parsed.labels };
		}
	} catch {
		// unreadable storage: start empty
	}
	return { definition, labels: {} };
}

function createLabelStore() {
	const store = writable<LabelSet>({ definition: '', labels: {} });

	function save(set: LabelSet) {
		store.set(set);
		try {
			localStorage.setItem(STORAGE_PREFIX + set.definition, JSON.stringify({ labels: set.labels }));
		} catch {
			// storage full or blocked: keep the in-memory copy
		}
	}

	return {
		subscribe: store.subscribe,
		/** Switch to the labels for a definition (called when a ROM opens). */
		use(definition: string) {
			if (get(store).definition !== definition) store.set(load(definition));
		},
		get(ref: Ref): UserLabel | undefined {
			return get(store).labels[refKey(ref)];
		},
		/** Set or clear (empty string) the label and/or note of one entity. */
		update(ref: Ref, change: { label?: string; note?: string }) {
			const set = get(store);
			const key = refKey(ref);
			const next: UserLabel = { ...set.labels[key], updated: new Date().toISOString() };
			if (change.label !== undefined) next.label = change.label.trim() || undefined;
			if (change.note !== undefined) next.note = change.note.trim() || undefined;
			const labels = { ...set.labels };
			if (!next.label && !next.note) delete labels[key];
			else labels[key] = next;
			save({ ...set, labels });
		},
		export(): LabelExport {
			const set = get(store);
			return {
				format: 'ff5kit-labels',
				version: 1,
				definition: set.definition,
				exported: new Date().toISOString(),
				labels: set.labels
			};
		},
		/**
		 * Merge an export into the current set. For entries in both, the newer change wins.
		 * Returns counts, or throws with a readable message.
		 */
		import(text: string): { added: number; updated: number; kept: number } {
			let data: unknown;
			try {
				data = JSON.parse(text);
			} catch {
				throw new Error("That file isn't JSON.");
			}
			const d = data as Partial<LabelExport>;
			if (d?.format !== 'ff5kit-labels' || typeof d.labels !== 'object' || !d.labels) {
				throw new Error("That file isn't an ff5kit label export.");
			}
			const set = get(store);
			if (d.definition && d.definition !== set.definition) {
				throw new Error(`Those labels are for ${d.definition}, and this ROM uses ${set.definition}.`);
			}
			const labels = { ...set.labels };
			let added = 0;
			let updated = 0;
			let kept = 0;
			for (const [key, value] of Object.entries(d.labels)) {
				if (!parseRefKey(key) || !value || typeof value !== 'object') continue;
				const incoming: UserLabel = {
					label: typeof value.label === 'string' ? value.label : undefined,
					note: typeof value.note === 'string' ? value.note : undefined,
					updated: typeof value.updated === 'string' ? value.updated : new Date(0).toISOString()
				};
				if (!incoming.label && !incoming.note) continue;
				const current = labels[key];
				if (!current) {
					labels[key] = incoming;
					added++;
				} else if (incoming.updated > current.updated) {
					labels[key] = incoming;
					updated++;
				} else {
					kept++;
				}
			}
			save({ ...set, labels });
			return { added, updated, kept };
		}
	};
}

export const labels = createLabelStore();
