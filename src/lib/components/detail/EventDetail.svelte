<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import EntityLink from '$lib/components/EntityLink.svelte';
	import Section from './Section.svelte';
	import ScriptView from './ScriptView.svelte';
	import { readEvent } from '$lib/script/readable.ts';
	import type { MapMode } from '$lib/rom/address.ts';
	import type { Analysis } from '$lib/crawl/analyze.ts';

	let { id, analysis, rom, mode }: { id: number; analysis: Analysis; rom: any; mode: MapMode } = $props();
	const f = $derived(analysis.facts);
	const e = $derived(f.events[id]);
	const runBy = $derived(f.eventRunBy.get(id) ?? []);
	const callers = $derived(f.callers.get(id) ?? []);
	const commands = $derived.by(() => {
		try {
			return rom.eventScript.item(id).command as any[];
		} catch {
			return [];
		}
	});
	const script = $derived(readEvent({ rom, facts: analysis.facts, eventId: id }));
	const onOff = (s: string) => (s === 'ON' ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-600 dark:text-stone-300');
</script>

{#if e}
	{#if e.tailBytes || e.missingSegments}
		<p class="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
			{#if e.tailBytes}The last {e.tailBytes} bytes come after the script's last reachable segment: probably leftover data, not code.{/if}
			{#if e.missingSegments}This script has fewer endings than its branches need; one branch may run on into the next event.{/if}
		</p>
	{/if}

	<Section title="Runs from" count={runBy.length + callers.length} empty="No trigger, NPC or event found that runs it. It may be started by the engine or by code.">
		<ul class="space-y-1">
			{#each runBy as r (r.kind + r.id)}
				<li>{r.kind === 'trigger' ? 'Trigger' : 'NPC'}: <EntityLink ref={{ kind: r.kind, id: r.id }} showId /></li>
			{/each}
			{#each callers as c (c)}
				<li>Called by event <EntityLink ref={{ kind: 'event', id: c }} showId /></li>
			{/each}
		</ul>
	</Section>

	<Section title="Calls" count={e.calls.length}>
		<ul class="space-y-1">{#each e.calls as c, i (i)}<li><EntityLink ref={{ kind: 'event', id: c }} showId /></li>{/each}</ul>
	</Section>

	<Section title="Event switches it sets" count={e.switchSets.length}>
		<ul class="space-y-1">
			{#each e.switchSets as s, i (i)}
				<li><EntityLink ref={{ kind: 'switch', id: s.id }} showId /> → <strong class={onOff(s.state)}>{s.state}</strong></li>
			{/each}
		</ul>
	</Section>

	{#if e.npcSwitchSets.length}
		<Section title="NPCs it shows or hides" count={e.npcSwitchSets.length}>
			<ul class="space-y-1">
				{#each e.npcSwitchSets as s, i (i)}
					<li><EntityLink ref={{ kind: 'npc', id: s.id }} showId /> → <strong class={onOff(s.state)}>{s.state === 'ON' ? 'shown' : 'hidden'}</strong></li>
				{/each}
			</ul>
		</Section>
	{/if}

	<Section title="Dialog" count={e.dialogRefs.length}>
		<ul class="space-y-1">
			{#each e.dialogRefs as d, i (i)}
				<li>
					{#if d.kind === 'npc'}
						<span class="text-stone-500">the running NPC's own dialog #{d.id}</span>
					{:else}
						<EntityLink ref={{ kind: 'dialog', id: d.id }} />{#if d.kind === 'yesNo'}<span class="ml-1 text-xs text-stone-500">(Yes/No)</span>{/if}
					{/if}
				</li>
			{/each}
		</ul>
	</Section>

	{#if e.battles.length || e.mapChanges.length || e.shops.length}
		<Section title="Battles, maps and shops">
			<ul class="space-y-1">
				{#each e.battles as b, i (i)}<li>Battle: <EntityLink ref={{ kind: 'battle', id: b }} showId /></li>{/each}
				{#each e.mapChanges as m, i (i)}<li>Sends the party to <EntityLink ref={{ kind: 'map', id: m }} showId /></li>{/each}
				{#each e.shops as s, i (i)}<li>Opens shop {s}</li>{/each}
			</ul>
		</Section>
	{/if}

	<Section title="Script" count={commands.length}>
		<ScriptView {script} fileOffset={e.fileOffset} {mode} />
	</Section>
{/if}
