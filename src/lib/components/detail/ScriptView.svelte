<!-- An event script as readable steps, split into the segments its branches reach. -->
<script lang="ts">
	import EntityLink from '$lib/components/EntityLink.svelte';
	import { fileToSnes, formatFile, formatSnes, type MapMode } from '$lib/rom/address.ts';
	import type { Part, ReadableScript, Step } from '$lib/script/readable.ts';

	let { script, fileOffset, mode }: { script: ReadableScript; fileOffset: number; mode: MapMode } = $props();

	const BYTES_KEY = 'ff5kit_show_bytes';
	let showBytes = $state(typeof localStorage !== 'undefined' && localStorage.getItem(BYTES_KEY) !== '0');
	$effect(() => {
		try {
			localStorage.setItem(BYTES_KEY, showBytes ? '1' : '0');
		} catch {
			// ignore
		}
	});

	const flat = (parts: Part[]) =>
		parts.map((p) => (typeof p === 'string' ? p : 'ref' in p ? `${p.ref.kind}${p.ref.id}` : 'object' in p ? `o${p.object}` : 'em' in p ? p.em : p.code)).join('|');

	interface Row {
		first: Step;
		count: number;
		bytes: number[];
		end: number;
	}
	/** Fold runs of identical steps ("Party: move down" six times) into one row. */
	function fold(steps: Step[]): Row[] {
		const rows: Row[] = [];
		for (const s of steps) {
			const last = rows[rows.length - 1];
			if (last && last.first.depth === s.depth && flat(last.first.parts) === flat(s.parts) && s.name !== 'End of Script') {
				last.count++;
				last.bytes.push(...s.bytes);
				last.end = s.offset + s.size;
			} else {
				rows.push({ first: s, count: 1, bytes: [...s.bytes], end: s.offset + s.size });
			}
		}
		return rows;
	}

	const hexBytes = (b: number[]) => b.map((x) => x.toString(16).toUpperCase().padStart(2, '0')).join(' ');
	const where = (offset: number) => {
		const file = fileOffset + offset;
		return `${formatSnes(fileToSnes(file, mode))} · file ${formatFile(file)}`;
	};
	const OBJECT_NOTE =
		"Map object. Which sprite this is depends on the NPCs present when the map loads, so the ROM alone doesn't say.";
	const segmentCount = $derived(script.segments.length);
	const unreachableBytes = $derived(script.unreachable.flatMap((s) => s.steps).reduce((n, s) => n + s.size, 0));
	const onlyPadding = $derived(script.unreachable.every((s) => s.steps.every((x) => x.name === 'End of Script')));
</script>

{#snippet parts(list: Part[])}
	{#each list as p, i (i)}
		{#if typeof p === 'string'}{p}{:else if 'ref' in p}<EntityLink ref={p.ref} />{:else if 'object' in p}<span
				class="cursor-help underline decoration-dotted decoration-stone-400 underline-offset-2"
				title={OBJECT_NOTE}>Object {p.object}</span
			>{:else if 'em' in p}<strong class="font-semibold">{p.em}</strong>{:else}<code class="font-mono text-xs">{p.code}</code>{/if}
	{/each}
{/snippet}

{#snippet steps(list: Step[])}
	<ol class="text-sm">
		{#each fold(list) as row (row.first.offset)}
			{@const s = row.first}
			<li class="flex items-baseline gap-3 py-0.5 {s.name === 'End of Script' ? 'text-stone-400' : ''}">
				<span class="w-10 shrink-0 cursor-help text-right font-mono text-xs text-stone-400" title={where(s.offset)}>+{s.offset}</span>
				<span
					class="min-w-0 flex-1 {s.depth ? 'border-l-2 border-emerald-200 dark:border-emerald-900' : ''}"
					style:padding-left="{s.depth * 1}rem"
					title={s.generic ? `${s.name}: no plain-English sentence for this command yet` : s.name}
				>
					<span class={s.generic ? 'text-stone-500 dark:text-stone-400' : ''}>{@render parts(s.parts)}</span>
					{#if row.count > 1}<span class="ml-1 rounded bg-stone-100 px-1 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">×{row.count}</span>{/if}
				</span>
				{#if showBytes}
					<span class="hidden max-w-[40%] shrink-0 truncate text-right font-mono text-xs text-stone-400 sm:inline" title={hexBytes(row.bytes)}>{hexBytes(row.bytes)}</span>
				{/if}
			</li>
		{/each}
	</ol>
{/snippet}

<div class="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
	<span>Hover a step's offset for its address. Steps in a box run inside the Repeat or Parallel above them.</span>
	<label class="flex cursor-pointer items-center gap-1.5">
		<input type="checkbox" bind:checked={showBytes} class="accent-emerald-600" /> Bytes
	</label>
</div>

{#each script.segments as seg (seg.index)}
	{#if segmentCount > 1}
		<h3 class="mt-4 mb-1 text-sm font-semibold first:mt-0">
			Segment {seg.index + 1}{#if seg.reachedBy}<span class="font-normal text-stone-500"> · {@render parts(seg.reachedBy)}</span>{:else if seg.index === 0}<span
					class="font-normal text-stone-500"> · runs first</span
				>{/if}
		</h3>
	{/if}
	{@render steps(seg.steps)}
{/each}

{#if script.unreachable.length && !onlyPadding}
	<details class="mt-4 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-900/20">
		<summary class="cursor-pointer text-amber-900 dark:text-amber-200">
			{unreachableBytes} bytes after the last segment anything can reach, decoded as if they were commands
		</summary>
		<div class="mt-2 opacity-80">
			{#each script.unreachable as seg (seg.index)}{@render steps(seg.steps)}{/each}
		</div>
	</details>
{/if}
