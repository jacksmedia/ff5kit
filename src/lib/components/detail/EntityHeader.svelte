<script lang="ts">
	import Addr from '$lib/components/Addr.svelte';
	import TierBadge from '$lib/components/TierBadge.svelte';
	import { labels } from '$lib/stores/labels';
	import { defaultName, KIND_INFO, type Ref } from '$lib/entities.ts';
	import { tierInfo } from '$lib/tiers.ts';
	import type { Entry } from '$lib/search/index.ts';
	import type { MapMode } from '$lib/rom/address.ts';

	let { ref, entry, mode }: { ref: Ref; entry: Entry | undefined; mode: MapMode } = $props();

	let editing = $state(false);
	let draft = $state('');
	let note = $state('');
	$effect(() => {
		// load the note for this entity whenever it changes
		note = entry?.user?.note ?? '';
		editing = false;
	});

	function startEdit() {
		draft = entry?.user?.label ?? entry?.title ?? '';
		editing = true;
	}
	function saveLabel() {
		labels.update(ref, { label: draft });
		editing = false;
	}
	function saveNote() {
		if ((entry?.user?.note ?? '') !== note.trim()) labels.update(ref, { note });
	}
</script>

<header class="rounded-2xl bg-white p-5 shadow dark:bg-stone-900">
	<p class="text-sm text-stone-500">{KIND_INFO[ref.kind].title} {ref.id}</p>
	{#if editing}
		<form
			class="mt-1 flex flex-wrap gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				saveLabel();
			}}
		>
			<!-- svelte-ignore a11y_autofocus -->
			<input
				bind:value={draft}
				autofocus
				aria-label="Your label"
				class="min-w-0 flex-1 rounded-lg border border-stone-300 bg-transparent px-3 py-1.5 text-xl font-semibold dark:border-stone-700 focus:outline-2 focus:outline-emerald-500"
				onkeydown={(e) => e.key === 'Escape' && (editing = false)}
			/>
			<button type="submit" class="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700">Save</button>
			<button type="button" class="rounded-lg px-3 py-1.5 text-sm text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800" onclick={() => (editing = false)}>Cancel</button>
		</form>
		<p class="mt-1 text-xs text-stone-500">Leave it empty and save to go back to the crawler's name.</p>
	{:else}
		<div class="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
			<h1 class="text-2xl font-bold break-words">{entry?.title ?? defaultName(ref)}</h1>
			{#if entry}<TierBadge tier={entry.tier} />{/if}
			<button type="button" class="text-sm text-emerald-600 hover:underline dark:text-emerald-400" onclick={startEdit}>
				{entry?.user?.label ? 'Edit your label' : 'Rename'}
			</button>
		</div>
	{/if}
	<dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
		{#if entry?.auto && entry.tier === 'yours'}
			<dt class="text-stone-500">Crawler's name</dt>
			<dd>{entry.auto.text} <TierBadge tier={entry.auto.tier} /></dd>
		{/if}
		{#if entry?.auto}
			<dt class="text-stone-500">Named from</dt>
			<dd>
				{entry.auto.why}{#if entry.auto.tier !== 'human'}<span class="text-stone-400">{` · ${tierInfo(entry.auto.tier).description}`}</span>{/if}
			</dd>
		{/if}
		{#if entry?.fileOffset !== undefined}
			<dt class="text-stone-500">Data</dt>
			<dd><Addr file={entry.fileOffset} {mode} />{#if entry.size !== undefined}<span class="ml-2 text-stone-500">{entry.size} byte{entry.size === 1 ? '' : 's'}</span>{/if}</dd>
		{/if}
	</dl>
	<label class="mt-3 block text-sm">
		<span class="text-stone-500">Your note</span>
		<textarea
			bind:value={note}
			onblur={saveNote}
			rows="2"
			placeholder="Anything you've worked out about this. Saved in this browser."
			class="mt-1 block w-full rounded-lg border border-stone-200 bg-transparent px-3 py-2 dark:border-stone-800 focus:outline-2 focus:outline-emerald-500"
		></textarea>
	</label>
</header>
