<script lang="ts">
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { searchIndex } from '$lib/stores/search';
	import { search, type Hit } from '$lib/search/index.ts';
	import { KIND_INFO, refHref } from '$lib/entities.ts';
	import TierBadge from './TierBadge.svelte';

	interface Props {
		query?: string;
		/** Header version: smaller, results in a dropdown. */
		compact?: boolean;
		autofocus?: boolean;
	}
	let { query = $bindable(''), compact = false, autofocus = false }: Props = $props();

	let input: HTMLInputElement | undefined = $state();
	let active = $state(0);
	let focused = $state(false);
	const listId = `search-results-${Math.random().toString(36).slice(2, 8)}`;

	const hits: Hit[] = $derived($searchIndex && query.trim() ? search($searchIndex, query, compact ? 12 : 40) : []);
	const open = $derived(hits.length > 0 && (!compact || focused));

	$effect(() => {
		// reset the highlight when the results change
		void hits;
		active = 0;
	});
	$effect(() => {
		// the input is disabled until the crawl finishes, so focus once it's enabled
		if (autofocus && $searchIndex) queueMicrotask(() => input?.focus());
	});

	function pick(hit: Hit | undefined) {
		if (!hit) return;
		if (compact) {
			query = '';
			input?.blur();
		}
		goto(`${base}${refHref(hit.entry.ref)}`);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			active = Math.min(active + 1, hits.length - 1);
			e.preventDefault();
		} else if (e.key === 'ArrowUp') {
			active = Math.max(active - 1, 0);
			e.preventDefault();
		} else if (e.key === 'Enter') {
			pick(hits[active]);
			e.preventDefault();
		} else if (e.key === 'Escape') {
			if (query) query = '';
			else input?.blur();
		}
	}

	// "/" focuses the search from anywhere, as on many sites.
	function onwindowkey(e: KeyboardEvent) {
		if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
		const t = e.target as HTMLElement | null;
		if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
		e.preventDefault();
		input?.focus();
	}
</script>

<svelte:window onkeydown={onwindowkey} />

<div class="relative {compact ? 'w-full max-w-sm' : 'w-full'}">
	<input
		bind:this={input}
		bind:value={query}
		{onkeydown}
		onfocus={() => (focused = true)}
		onblur={() => setTimeout(() => (focused = false), 150)}
		type="search"
		role="combobox"
		aria-expanded={open}
		aria-controls={listId}
		aria-activedescendant={open ? `${listId}-${active}` : undefined}
		aria-autocomplete="list"
		aria-label="Search the ROM"
		placeholder={compact ? 'Search  ( / )' : 'Search events, switches, NPCs, maps, dialog, or paste an address'}
		disabled={!$searchIndex}
		class="w-full rounded-xl border border-stone-300 bg-white px-4 dark:border-stone-700 dark:bg-stone-900 focus:outline-2 focus:outline-emerald-500 disabled:opacity-60
			{compact ? 'py-1.5 text-sm' : 'py-3 text-lg shadow-sm'}"
	/>
	{#if open}
		<ul
			id={listId}
			role="listbox"
			aria-label="Search results"
			class="{compact
				? 'absolute left-0 right-0 top-full z-40 mt-1 max-h-[70vh] overflow-y-auto rounded-xl border border-stone-200 bg-white shadow-lg dark:border-stone-800 dark:bg-stone-900'
				: 'mt-3 overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900'} divide-y divide-stone-100 dark:divide-stone-800"
		>
			{#each hits as hit, i (hit.entry.key)}
				<li
					id="{listId}-{i}"
					role="option"
					aria-selected={i === active}
					class="cursor-pointer px-3 py-2 {i === active ? 'bg-emerald-50 dark:bg-emerald-900/20' : ''}"
					onmousedown={(e) => {
						e.preventDefault();
						pick(hit);
					}}
					onmouseenter={() => (active = i)}
				>
					<div class="flex items-baseline gap-2">
						<span class="w-24 shrink-0 text-xs text-stone-400">{KIND_INFO[hit.entry.ref.kind].title} {hit.entry.ref.id}</span>
						<span class="min-w-0 flex-1 truncate {compact ? 'text-sm' : ''}">{hit.entry.title}</span>
						<TierBadge tier={hit.entry.tier} />
					</div>
					{#if hit.note || hit.entry.sub}
						<div class="ml-26 truncate text-xs text-stone-500 dark:text-stone-400">{hit.note ?? hit.entry.sub}</div>
					{/if}
				</li>
			{/each}
		</ul>
	{:else if !compact && query.trim() && $searchIndex}
		<p class="mt-3 text-sm text-stone-500">Nothing matches “{query.trim()}”.</p>
	{/if}
</div>
