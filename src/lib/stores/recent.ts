// Recently opened entities, newest first, kept in this browser.
import { writable } from 'svelte/store';
import { parseRefKey, refKey, type Ref } from '$lib/entities.ts';

const KEY = 'ff5kit_recent';
const MAX = 12;

function read(): string[] {
	try {
		const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		return Array.isArray(list) ? list.filter((k) => typeof k === 'string' && parseRefKey(k)) : [];
	} catch {
		return [];
	}
}

function createRecent() {
	const store = writable<string[]>(typeof localStorage === 'undefined' ? [] : read());
	return {
		subscribe: store.subscribe,
		visit(ref: Ref) {
			store.update((list) => {
				const next = [refKey(ref), ...list.filter((k) => k !== refKey(ref))].slice(0, MAX);
				try {
					localStorage.setItem(KEY, JSON.stringify(next));
				} catch {
					// ignore
				}
				return next;
			});
		}
	};
}

export const recent = createRecent();
