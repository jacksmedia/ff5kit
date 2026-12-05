<script lang="ts">
	import { base } from '$app/paths';
	import RomPicker from '$lib/components/RomPicker.svelte';
	import RomInfo from '$lib/components/RomInfo.svelte';
	import SearchBox from '$lib/components/SearchBox.svelte';
	import TierBadge from '$lib/components/TierBadge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { romStore } from '$lib/stores/rom';
	import { searchIndex } from '$lib/stores/search';
	import { labels } from '$lib/stores/labels';
	import { recent } from '$lib/stores/recent';
	import { defaultName, KIND_INFO, parseRefKey, refHref, refKey, type Ref } from '$lib/entities.ts';

	const EXAMPLES = ['game start', 'sw 12', 'kuzar', 'map tule', 'dialog crystal', '$C8:4A39'];
	const hex8 = (n: number) => n.toString(16).toUpperCase().padStart(8, '0');

	let query = $state('');
	let importMessage = $state('');
	const labelCount = $derived(Object.keys($labels.labels).length);
	const recentRefs = $derived(
		$recent
			.map(parseRefKey)
			.filter((r): r is Ref => r !== null)
			.slice(0, 8)
	);

	function exportLabels() {
		const data = labels.export();
		const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `ff5kit-labels-${data.definition}-${data.exported.slice(0, 10)}.json`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}

	async function importLabels(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		try {
			const r = labels.import(await file.text());
			importMessage = `Imported: ${r.added} new, ${r.updated} newer than yours, ${r.kept} kept because yours were newer.`;
		} catch (err) {
			importMessage = err instanceof Error ? err.message : String(err);
		}
	}
</script>

<main class="mx-auto max-w-6xl px-4 py-10">
	{#if $romStore.status === 'empty' || $romStore.status === 'loading'}
		<div class="mx-auto max-w-xl">
			<h1 class="text-3xl font-bold text-emerald-600 dark:text-emerald-400">ff5kit</h1>
			<p class="mt-2 text-stone-600 dark:text-stone-400">
				A Final Fantasy V explorer: events, switches, maps and the links between them, decoded
				straight from your ROM.
			</p>
			<div class="mt-8">
				{#if $romStore.status === 'loading'}
					<div class="rounded-2xl p-8 text-center animate-shimmer" aria-live="polite">
						Decoding {$romStore.fileName}…
					</div>
				{:else}
					<RomPicker />
				{/if}
			</div>
		</div>
	{:else if $romStore.status === 'unknown'}
		{@const s = $romStore}
		<div class="mx-auto max-w-xl rounded-2xl bg-white dark:bg-stone-900 p-6 shadow">
			<h2 class="text-xl font-semibold">Unrecognized ROM</h2>
			<p class="mt-2 text-sm text-stone-600 dark:text-stone-400">
				{s.fileName} (CRC32 <span class="font-mono">{hex8(s.crc)}</span>) doesn't match a known
				release. That's expected for a hack. It can be opened with the RPGe definition, which is right
				for any table the hack didn't move.
			</p>
			<div class="mt-4 flex gap-3">
				<Button onclick={() => romStore.openWith(s.fileName, s.bytes)}>Open with RPGe definition</Button>
				<Button variant="ghost" onclick={() => romStore.close()}>Cancel</Button>
			</div>
		</div>
	{:else if $romStore.status === 'error'}
		<div class="mx-auto max-w-xl rounded-2xl bg-white dark:bg-stone-900 p-6 shadow" role="alert">
			<h2 class="text-xl font-semibold text-red-600">Couldn't open {$romStore.fileName}</h2>
			<p class="mt-2 font-mono text-sm">{$romStore.message}</p>
			<div class="mt-4"><Button variant="secondary" onclick={() => romStore.close()}>Try another file</Button></div>
		</div>
	{:else if $romStore.status === 'ready'}
		{@const { rom, info } = $romStore.loaded}
		<div class="mx-auto max-w-3xl">
			<SearchBox bind:query autofocus />
			{#if !query.trim()}
				{#if $romStore.analysisError}
					<p class="mt-3 text-sm text-red-600" role="alert">The crawl failed: {$romStore.analysisError}</p>
				{:else if !$searchIndex}
					<div class="mt-3 rounded-lg p-4 text-sm animate-shimmer" aria-live="polite">Crawling events, scripts and maps…</div>
				{:else}
					<div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
						<span class="text-stone-500">Try</span>
						{#each EXAMPLES as ex (ex)}
							<button
								type="button"
								class="rounded-full border border-stone-300 px-3 py-0.5 font-mono text-xs hover:border-emerald-500 hover:text-emerald-700 dark:border-stone-700 dark:hover:text-emerald-400"
								onclick={() => (query = ex)}>{ex}</button
							>
						{/each}
					</div>
					<p class="mt-2 text-xs text-stone-500">
						Start with a kind (event, trigger, npc, sw, map, battle, dialog) to search only that, or paste a
						SNES address or file offset to see what's stored there.
					</p>

					{#if recentRefs.length}
						<section class="mt-8">
							<h2 class="text-sm font-semibold text-stone-500">Recently opened</h2>
							<ul class="mt-2 divide-y divide-stone-100 rounded-xl bg-white shadow dark:divide-stone-800 dark:bg-stone-900">
								{#each recentRefs as r (refKey(r))}
									{@const e = $searchIndex.get(r)}
									<li class="flex items-baseline gap-2 px-3 py-2 text-sm">
										<span class="w-24 shrink-0 text-xs text-stone-400">{KIND_INFO[r.kind].title} {r.id}</span>
										<a class="min-w-0 flex-1 truncate hover:text-emerald-600" href="{base}{refHref(r)}">{e?.title ?? defaultName(r)}</a>
										{#if e}<TierBadge tier={e.tier} />{/if}
									</li>
								{/each}
							</ul>
						</section>
					{/if}

					<section class="mt-8 rounded-2xl bg-white p-5 shadow dark:bg-stone-900">
						<h2 class="font-semibold">Your labels</h2>
						<p class="mt-1 text-sm text-stone-500">
							{labelCount
								? `${labelCount} label${labelCount === 1 ? '' : 's'} and notes for ${$labels.definition}, kept in this browser.`
								: `Rename anything from its page. Labels and notes stay in this browser, one set per definition (${$labels.definition}).`}
						</p>
						<div class="mt-3 flex flex-wrap gap-2">
							<Button size="sm" variant="secondary" disabled={!labelCount} onclick={exportLabels}>Export as JSON</Button>
							<label
								class="inline-flex cursor-pointer items-center rounded-lg px-3 py-2 text-sm font-semibold text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/20 focus-within:ring-2 focus-within:ring-emerald-500"
							>
								Import…
								<input type="file" accept=".json,application/json" class="sr-only" onchange={importLabels} />
							</label>
						</div>
						{#if importMessage}<p class="mt-2 text-sm" role="status">{importMessage}</p>{/if}
					</section>
				{/if}
			{/if}

			<details class="mt-8 rounded-2xl bg-white shadow dark:bg-stone-900">
				<summary class="cursor-pointer px-5 py-4 font-semibold">About this ROM</summary>
				<div class="px-1 pb-1"><RomInfo {rom} {info} /></div>
			</details>
		</div>
	{/if}
</main>
