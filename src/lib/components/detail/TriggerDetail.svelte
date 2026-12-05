<script lang="ts">
	import Section from './Section.svelte';
	import Blocks from './Blocks.svelte';
	import Placements from './Placements.svelte';
	import type { Analysis } from '$lib/crawl/analyze.ts';

	let { id, analysis }: { id: number; analysis: Analysis } = $props();
	const t = $derived(analysis.facts.triggers[id]);
	const placements = $derived(analysis.facts.triggerPlacements.get(id) ?? []);
</script>

{#if t}
	<Section title="Placed on" count={placements.length} empty="Not placed on any map."><Placements {placements} /></Section>
	<Section title="What it does" count={t.blocks.length} empty="No blocks."><Blocks blocks={t.blocks} /></Section>
{/if}
