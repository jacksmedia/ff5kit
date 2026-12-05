<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, count, empty = 'None found.', children }: { title: string; count?: number; empty?: string; children?: Snippet } = $props();
</script>

<section class="mt-4 rounded-2xl bg-white p-5 shadow dark:bg-stone-900">
	<h2 class="font-semibold">
		{title}{#if count !== undefined}<span class="ml-2 text-sm font-normal text-stone-400">{count}</span>{/if}
	</h2>
	{#if count === 0 || !children}
		<p class="mt-2 text-sm text-stone-500">{empty}</p>
	{:else}
		<div class="mt-2 text-sm">{@render children()}</div>
	{/if}
</section>
