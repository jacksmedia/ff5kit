import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// Static files only: there is no server, so a ROM can never be uploaded anywhere.
		adapter: adapter({ fallback: '200.html' }),
		alias: {
			$lib: './src/lib'
		}
	}
};

export default config;
