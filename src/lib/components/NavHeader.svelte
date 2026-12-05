<script lang="ts">
	import { romStore } from '$lib/stores/rom';
	import { theme } from '$lib/stores/theme';
</script>

<header
	class="sticky top-0 z-30 border-b border-stone-200 dark:border-stone-800 bg-white/90 dark:bg-stone-950/90 backdrop-blur"
>
	<div class="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
		<a href="/" class="text-lg font-bold text-emerald-600 dark:text-emerald-400">ff5kit</a>
		{#if $romStore.status === 'ready'}
			<span class="truncate text-sm text-stone-500" title={$romStore.loaded.info.fileName}>
				{$romStore.loaded.info.fileName}
			</span>
			<button
				type="button"
				class="text-sm text-stone-500 hover:text-emerald-600"
				onclick={() => romStore.close()}
			>
				Close ROM
			</button>
		{/if}
		<button
			type="button"
			class="ml-auto rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
			onclick={() => theme.toggle()}
			aria-label="Toggle dark mode"
		>
			{$theme === 'dark' ? 'Light' : 'Dark'}
		</button>
	</div>
</header>
