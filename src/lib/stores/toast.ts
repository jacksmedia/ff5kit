import { writable } from 'svelte/store';

export interface ToastState {
	message: string;
	type: 'success' | 'error';
}

const DEFAULT_SUCCESS_MS = 1500;
const DEFAULT_ERROR_MS = 2500;

function createToastStore() {
	const { subscribe, set } = writable<ToastState | null>(null);
	let timeout: ReturnType<typeof setTimeout> | null = null;

	function clear() {
		if (timeout) {
			clearTimeout(timeout);
			timeout = null;
		}
		set(null);
	}

	function show(message: string, type: 'success' | 'error' = 'success', duration?: number) {
		if (timeout) clearTimeout(timeout);

		set({ message, type });

		const ms = duration ?? (type === 'error' ? DEFAULT_ERROR_MS : DEFAULT_SUCCESS_MS);
		timeout = setTimeout(() => {
			set(null);
		}, ms);
	}

	return {
		subscribe,
		show,
		error: (message: string) => show(message, 'error'),
		success: (message: string) => show(message, 'success'),
		clear
	};
}

export const toast = createToastStore();
