<script lang="ts">
	import EntityLink from '$lib/components/EntityLink.svelte';
	import Section from './Section.svelte';
	import type { Analysis } from '$lib/crawl/analyze.ts';

	let { id, analysis }: { id: number; analysis: Analysis } = $props();
	const setters = $derived(analysis.facts.switchSetters.get(id) ?? []);
	const checkers = $derived(analysis.facts.switchCheckers.get(id) ?? []);
	// $7E:0A14 holds switches 0-255, $7E:0A34 switches 256-511, one bit each.
	const byte = $derived(0x0a14 + (id >> 3));
	const onOff = (s: string) => (s === 'ON' ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-600 dark:text-stone-300');
</script>

<p class="mt-4 text-sm text-stone-500">
	Stored in RAM at <span class="font-mono">$7E:{byte.toString(16).toUpperCase().padStart(4, '0')}</span>, bit {id & 7}
	(mask <span class="font-mono">${(1 << (id & 7)).toString(16).toUpperCase().padStart(2, '0')}</span>).
</p>
<Section title="Set by" count={setters.length} empty="No event sets it.">
	<ul class="space-y-1">
		{#each setters as s, i (i)}
			<li><EntityLink ref={{ kind: 'event', id: s.event }} showId /> → <strong class={onOff(s.state)}>{s.state}</strong></li>
		{/each}
	</ul>
</Section>
<Section title="Checked by" count={checkers.length} empty="No trigger or NPC script checks it.">
	<ul class="space-y-1">
		{#each checkers as c, i (i)}
			<li>
				{c.kind === 'trigger' ? 'Trigger' : 'NPC'} <EntityLink ref={{ kind: c.kind, id: c.id }} showId />
				<span class="text-stone-500">wants it</span> <strong class={onOff(c.state)}>{c.state}</strong>
			</li>
		{/each}
	</ul>
</Section>
