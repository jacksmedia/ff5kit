import { writable } from 'svelte/store';
import { browser } from '$app/environment';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'ff5kit_theme';

function getInitialTheme(): Theme {
	if (!browser) return 'light';
	return (localStorage.getItem(STORAGE_KEY) as Theme) ?? 'light';
}

function createThemeStore() {
	const { subscribe, set, update } = writable<Theme>(getInitialTheme());

	return {
		subscribe,
		toggle: () => {
			update((current) => {
				const next: Theme = current === 'light' ? 'dark' : 'light';
				if (browser) {
					localStorage.setItem(STORAGE_KEY, next);
					document.documentElement.classList.toggle('dark', next === 'dark');
				}
				return next;
			});
		},
		set: (theme: Theme) => {
			if (browser) {
				localStorage.setItem(STORAGE_KEY, theme);
				document.documentElement.classList.toggle('dark', theme === 'dark');
			}
			set(theme);
		}
	};
}

export const theme = createThemeStore();
