<script lang="ts">
	import { romStore } from '$lib/stores/rom';
	import { theme } from '$lib/stores/theme';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import SearchBox from './SearchBox.svelte';

	const onHome = $derived(page.url.pathname === `${base}/` || page.url.pathname === base);
</script>

<header
	class="sticky top-0 z-30 border-b border-stone-200 dark:border-stone-800 bg-white/90 dark:bg-stone-950/90 backdrop-blur"
>
	<div class="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
		<a href="{base}/" class="text-lg font-bold text-emerald-600 dark:text-emerald-400">ff5kit</a>
		{#if $romStore.status === 'ready'}
			{#if onHome}
				<span class="hidden truncate text-sm text-stone-500 sm:inline" title={$romStore.loaded.info.fileName}>
					{$romStore.loaded.info.fileName}
				</span>
			{:else}
				<div class="min-w-0 flex-1"><SearchBox compact /></div>
			{/if}
			<button
				type="button"
				class="shrink-0 whitespace-nowrap text-sm text-stone-500 hover:text-emerald-600"
				onclick={() => romStore.close()}
			>
				Close ROM
			</button>
		{/if}
		<button
			type="button"
			class="ml-auto shrink-0 rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
			onclick={() => theme.toggle()}
			aria-label="Toggle dark mode"
		>
			{$theme === 'dark' ? 'Light' : 'Dark'}
		</button>
	</div>
</header>
