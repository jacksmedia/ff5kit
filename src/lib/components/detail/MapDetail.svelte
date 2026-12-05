<script lang="ts">
	import EntityLink from '$lib/components/EntityLink.svelte';
	import Section from './Section.svelte';
	import type { Analysis } from '$lib/crawl/analyze.ts';

	let { id, analysis }: { id: number; analysis: Analysis } = $props();
	const f = $derived(analysis.facts);
	const m = $derived(f.maps[id]);
	const entrancesTo = $derived(f.mapEntrancesTo.get(id) ?? []);
	const reachedBy = $derived(f.mapReachedBy.get(id) ?? []);
	const exits = $derived(m ? [...new Map(m.entrances.map((e) => [e.destMap, e])).values()] : []);
</script>

{#if m}
	<dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-2xl bg-white p-5 text-sm shadow dark:bg-stone-900">
		<dt class="text-stone-500">Song</dt><dd>{m.song}</dd>
		<dt class="text-stone-500">Tileset</dt><dd>{m.tileset}</dd>
		<dt class="text-stone-500">Random battles</dt>
		<dd>{m.battleProbability ? `group ${m.battleGroup}, rate ${m.battleProbability}` : 'none'}</dd>
		<dt class="text-stone-500">Treasure chests</dt><dd>{m.treasures.length}</dd>
	</dl>

	<Section title="Exits to" count={exits.length} empty="No exit tiles.">
		<ul class="space-y-1">
			{#each exits as e, i (i)}
				<li><EntityLink ref={{ kind: 'map', id: e.destMap }} showId /> <span class="text-stone-500">from ({e.x}, {e.y})</span></li>
			{/each}
		</ul>
	</Section>
	<Section title="Entered from" count={entrancesTo.length + reachedBy.length} empty="No exit tile or event leads here.">
		<ul class="space-y-1">
			{#each entrancesTo as e, i (i)}
				<li><EntityLink ref={{ kind: 'map', id: e.map }} showId /> <span class="text-stone-500">exit at ({e.x}, {e.y})</span></li>
			{/each}
			{#each reachedBy as ev (ev)}
				<li>Event <EntityLink ref={{ kind: 'event', id: ev }} showId /></li>
			{/each}
		</ul>
	</Section>
	<Section title="Triggers" count={m.eventTriggers.length}>
		<ul class="space-y-1">
			{#each m.eventTriggers as t, i (i)}
				<li><EntityLink ref={{ kind: 'trigger', id: t.trigger }} showId /> <span class="text-stone-500">at ({t.x}, {t.y})</span></li>
			{/each}
		</ul>
	</Section>
	<Section title="NPCs" count={m.npcs.length}>
		<ul class="space-y-1">
			{#each m.npcs as n, i (i)}
				<li><EntityLink ref={{ kind: 'npc', id: n.script }} showId /> <span class="text-stone-500">at ({n.x}, {n.y})</span></li>
			{/each}
		</ul>
	</Section>
{/if}
