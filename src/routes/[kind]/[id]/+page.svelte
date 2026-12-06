<script lang="ts">
	import { base } from '$app/paths';
	import RomPicker from '$lib/components/RomPicker.svelte';
	import EntityHeader from '$lib/components/detail/EntityHeader.svelte';
	import EventDetail from '$lib/components/detail/EventDetail.svelte';
	import TriggerDetail from '$lib/components/detail/TriggerDetail.svelte';
	import NpcDetail from '$lib/components/detail/NpcDetail.svelte';
	import SwitchDetail from '$lib/components/detail/SwitchDetail.svelte';
	import MapDetail from '$lib/components/detail/MapDetail.svelte';
	import BattleDetail from '$lib/components/detail/BattleDetail.svelte';
	import DialogDetail from '$lib/components/detail/DialogDetail.svelte';
	import { romStore } from '$lib/stores/rom';
	import { searchIndex } from '$lib/stores/search';
	import { recent } from '$lib/stores/recent';
	import { defaultName, KIND_INFO } from '$lib/entities.ts';

	let { data } = $props();
	const ref = $derived(data.ref);
	const entry = $derived($searchIndex?.get(ref));
	const ready = $derived($romStore.status === 'ready' && $romStore.analysis !== null);

	$effect(() => {
		if (entry) recent.visit(ref);
	});
</script>

<svelte:head><title>{entry?.title ?? defaultName(ref)} · ff5kit</title></svelte:head>

<main class="mx-auto max-w-3xl px-4 py-6">
	{#if $romStore.status !== 'ready'}
		<div class="mx-auto max-w-xl">
			<p class="mb-4 text-stone-600 dark:text-stone-400">
				Open a ROM to see {defaultName(ref).toLowerCase()}. The ROM stays in this tab, so it has to be opened again after a reload.
			</p>
			<RomPicker />
		</div>
	{:else if $romStore.analysisError}
		<p class="text-red-600" role="alert">The crawl failed: {$romStore.analysisError}</p>
	{:else if !ready || !$searchIndex}
		<div class="rounded-2xl p-8 text-center animate-shimmer" aria-live="polite">Crawling events, scripts and maps…</div>
	{:else if !entry}
		<div class="rounded-2xl bg-white p-6 shadow dark:bg-stone-900">
			<h1 class="text-xl font-semibold">No {KIND_INFO[ref.kind].title.toLowerCase()} {ref.id} in this ROM</h1>
			<p class="mt-2 text-sm text-stone-500">
				{ref.kind === 'battle' && ref.id > 127
					? 'The battle command masks its group number with $7F, so only groups 0-127 can be fought.'
					: 'The number is past the end of the table, or nothing is stored there.'}
				<a class="text-emerald-600 hover:underline" href="{base}/">Back to search</a>
			</p>
		</div>
	{:else if $romStore.analysis}
		{@const analysis = $romStore.analysis}
		{@const rom = $romStore.loaded.rom}
		<EntityHeader {ref} {entry} mode={$romStore.loaded.info.mode} />
		{#if ref.kind === 'event'}
			<EventDetail id={ref.id} {analysis} {rom} mode={$romStore.loaded.info.mode} />
		{:else if ref.kind === 'trigger'}
			<TriggerDetail id={ref.id} {analysis} />
		{:else if ref.kind === 'npc'}
			<NpcDetail id={ref.id} {analysis} />
		{:else if ref.kind === 'switch'}
			<SwitchDetail id={ref.id} {analysis} />
		{:else if ref.kind === 'map'}
			<MapDetail id={ref.id} {analysis} />
		{:else if ref.kind === 'battle'}
			<BattleDetail id={ref.id} {analysis} {rom} />
		{:else if ref.kind === 'dialog'}
			<DialogDetail id={ref.id} {analysis} {rom} />
		{/if}
	{/if}
</main>
