<script lang="ts">
	import EntityLink from '$lib/components/EntityLink.svelte';
	import type { Placement } from '$lib/crawl/facts.ts';
	let { placements }: { placements: Placement[] } = $props();
</script>

<ul class="space-y-1">
	{#each placements as p, i (i)}
		<li><EntityLink ref={{ kind: 'map', id: p.map }} showId /> <span class="text-stone-500">at ({p.x}, {p.y})</span></li>
	{/each}
</ul>
