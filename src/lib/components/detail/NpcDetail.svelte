<script lang="ts">
	import EntityLink from '$lib/components/EntityLink.svelte';
	import Section from './Section.svelte';
	import Blocks from './Blocks.svelte';
	import Placements from './Placements.svelte';
	import type { Analysis } from '$lib/crawl/analyze.ts';

	let { id, analysis }: { id: number; analysis: Analysis } = $props();
	const f = $derived(analysis.facts);
	const n = $derived(f.npcScripts[id]);
	const placements = $derived(f.npcPlacements.get(id) ?? []);
	const shownBy = $derived(f.npcSwitchSetters.get(id) ?? []);
</script>

{#if n}
	<p class="mt-4 text-sm text-stone-500">NPC switch {id} decides whether this NPC is on screen.</p>
	<Section title="Placed on" count={placements.length} empty="Not placed on any map."><Placements {placements} /></Section>
	<Section title="Its dialog" count={n.dialogs.length} empty="No dialog list.">
		<ol class="list-decimal space-y-1 pl-6">
			{#each n.dialogs as d, i (i)}<li><EntityLink ref={{ kind: 'dialog', id: d }} /></li>{/each}
		</ol>
		<p class="mt-2 text-xs text-stone-500">Events "NPC Dialog 1" to "NPC Dialog 8" show the entry with that number.</p>
	</Section>
	<Section title="What talking to it does" count={n.blocks.length}><Blocks blocks={n.blocks} /></Section>
	<Section title="Events that show or hide it" count={shownBy.length}>
		<ul class="space-y-1">
			{#each shownBy as s, i (i)}
				<li><EntityLink ref={{ kind: 'event', id: s.event }} showId /> → <strong>{s.state === 'ON' ? 'shown' : 'hidden'}</strong></li>
			{/each}
		</ul>
	</Section>
{/if}
