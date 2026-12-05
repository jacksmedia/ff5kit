<script lang="ts">
	import RomPicker from '$lib/components/RomPicker.svelte';
	import Addr from '$lib/components/Addr.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { romStore } from '$lib/stores/rom';
	import { formatFile, formatSnes, parseAddress } from '$lib/rom/address.ts';
	import { itemFileOffset, label, summarize } from '$lib/rom/objects.ts';
	import { countNamed } from '$lib/crawl/analyze.ts';

	// Arrays shown in the summary for now. Search (Sprint 2) replaces this as the way in.
	const SUMMARY_TABLES = [
		'eventScript',
		'triggerScript',
		'npcScript',
		'dialog',
		'mapProperties',
		'eventTriggers',
		'entranceTriggers',
		'npcProperties',
		'battleProperties',
		'monsterProperties',
		'monsterName'
	];

	const hex8 = (n: number) => n.toString(16).toUpperCase().padStart(8, '0');

	// Events picked to show each naming rule at work. Sprint 2's search replaces this list.
	const SAMPLE_EVENTS = [16, 38, 88, 93, 155, 218, 412, 494, 550, 640, 1407, 1794];
	const NAME_TABLES = [
		['events', 'Event scripts'],
		['triggers', 'Trigger scripts'],
		['npcs', 'NPCs / NPC switches'],
		['eventSwitches', 'Event switches'],
		['battleGroupsEvent', 'Event battle groups'],
		['battleGroupsRandom', 'Random battle groups']
	] as const;

	let lookup = $state('');
	const lookupResult = $derived.by(() => {
		if ($romStore.status !== 'ready' || !lookup.trim()) return null;
		return parseAddress(lookup, $romStore.loaded.info.mode) ?? 'invalid';
	});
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
		<section class="rounded-2xl bg-white dark:bg-stone-900 p-6 shadow">
			<h2 class="text-xl font-semibold">{info.headerTitle || info.fileName}</h2>
			<dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
				<dt class="text-stone-500">File</dt>
				<dd>{info.fileName}{info.hadHeader ? ' (512-byte copier header removed)' : ''}</dd>
				<dt class="text-stone-500">CRC32</dt>
				<dd class="font-mono">{hex8(info.crc32)}</dd>
				<dt class="text-stone-500">Size</dt>
				<dd>
					<span class="font-mono">{formatFile(info.fileSize - (info.hadHeader ? 0x200 : 0))}</span>
					bytes{info.fileSize - (info.hadHeader ? 0x200 : 0) !== info.expectedSize
						? `; the definition expects ${formatFile(info.expectedSize)}, so this ROM was expanded`
						: ''}
				</dd>
				<dt class="text-stone-500">Definition</dt>
				<dd>
					{info.definition.name}
					{#if info.exactMatch}
						<span class="ml-1 rounded bg-emerald-100 dark:bg-emerald-900/40 px-1.5 text-xs text-emerald-700 dark:text-emerald-300">exact match</span>
					{:else}
						<span class="ml-1 rounded bg-amber-100 dark:bg-amber-900/40 px-1.5 text-xs text-amber-800 dark:text-amber-300">fallback</span>
					{/if}
				</dd>
				<dt class="text-stone-500">Map mode</dt>
				<dd>{info.mode}</dd>
				<dt class="text-stone-500">Decoded in</dt>
				<dd>{info.loadMs} ms</dd>
			</dl>
			{#if !info.exactMatch}
				<p class="mt-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 p-3 text-sm text-amber-900 dark:text-amber-200">
					This is a hack, read with the RPGe layout. Data reached through pointer tables (events,
					triggers, dialog) follows the hack's own pointers. Names come from crawling this ROM, so
					rewritten events get names from their new content. The hand-written names are by index and
					can be stale where the hack reused a slot.
				</p>
			{/if}
			{#if info.relocation && (info.relocation.relocations.length || info.relocation.hooks.length)}
				{@const rel = info.relocation}
				<div class="mt-4 text-sm">
					<h3 class="font-semibold">What this hack changed in the table layout</h3>
					{#if rel.relocations.length}
						<p class="mt-1 text-stone-500">
							Tables the hack moved, found by reading the same instructions RPGe uses to reach them.
						</p>
						<ul class="mt-2 space-y-1">
							{#each rel.relocations as m (m.table + m.part)}
								<li>
									<span class="font-mono">{m.table}{m.part === 'pointerTable' ? ' pointers' : ''}</span>
									<span class="font-mono text-stone-500">{formatSnes(m.from)} → {formatSnes(m.to)}</span>
									{#if m.applied}
										<span class="ml-1 whitespace-nowrap rounded bg-emerald-100 dark:bg-emerald-900/40 px-1.5 text-xs text-emerald-700 dark:text-emerald-300">followed</span>
									{:else}
										<span class="ml-1 whitespace-nowrap rounded bg-amber-100 dark:bg-amber-900/40 px-1.5 text-xs text-amber-800 dark:text-amber-300">not followed</span>
										<span class="text-stone-500">{m.reason}</span>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
					{#if rel.hooks.length}
						<p class="mt-3 text-stone-500">
							The hack rewrote the code that reads these tables, often to jump into its own routine.
							Data it reaches some other way won't show up here.
						</p>
						<p class="mt-1 font-mono text-xs leading-relaxed">
							{rel.hooks.map((h) => h.table + (h.part === 'pointerTable' ? ' pointers' : '')).join(' · ')}
						</p>
					{/if}
				</div>
			{/if}
		</section>

		<section class="mt-6 rounded-2xl bg-white dark:bg-stone-900 p-6 shadow">
			<h3 class="font-semibold">Address lookup</h3>
			<p class="mt-1 text-sm text-stone-500">
				Paste a CPU address (<span class="font-mono">$C8:49DC</span>) or a file offset
				(<span class="font-mono">0x0849DC</span>).
			</p>
			<input
				bind:value={lookup}
				placeholder="$C8:49DC"
				aria-label="Address to convert"
				class="mt-3 w-64 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 font-mono text-sm focus:outline-2 focus:outline-emerald-500"
			/>
			{#if lookupResult === 'invalid'}
				<p class="mt-2 text-sm text-red-600">Not a ROM address in {info.mode} mode.</p>
			{:else if lookupResult}
				<p class="mt-2 text-sm">
					<span class="font-mono">{formatSnes(lookupResult.snes)}</span> = file offset
					<span class="font-mono">{formatFile(lookupResult.fileOffset)}</span>, byte value
					<span class="font-mono">
						${$romStore.loaded.data[lookupResult.fileOffset]?.toString(16).toUpperCase().padStart(2, '0') ?? '--'}
					</span>
				</p>
			{/if}
		</section>

		<section class="mt-6 rounded-2xl bg-white dark:bg-stone-900 p-6 shadow">
			<h3 class="font-semibold">Tables</h3>
			<p class="mt-1 text-sm text-stone-500">Hover an address for its file offset and mirrors.</p>
			<table class="mt-3 w-full text-sm">
				<thead class="text-left text-stone-500">
					<tr><th class="py-1 font-normal">Table</th><th class="font-normal">Entries</th><th class="font-normal">Starts at</th></tr>
				</thead>
				<tbody>
					{#each summarize(rom, SUMMARY_TABLES) as t (t.key)}
						<tr class="border-t border-stone-100 dark:border-stone-800">
							<td class="py-1.5">{t.name}</td>
							<td>{t.count}</td>
							<td><Addr file={t.fileOffset} mode={info.mode} /></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>

		{@const analysis = $romStore.analysis}
		<section class="mt-6 rounded-2xl bg-white dark:bg-stone-900 p-6 shadow">
			<h3 class="font-semibold">Names from the crawl</h3>
			{#if $romStore.analysisError}
				<p class="mt-2 text-sm text-red-600" role="alert">The crawl failed: {$romStore.analysisError}</p>
			{:else if !analysis}
				<div class="mt-3 rounded-lg p-4 text-sm animate-shimmer" aria-live="polite">Crawling events, scripts and maps…</div>
			{:else}
				<p class="mt-1 text-sm text-stone-500">
					Crawled and named in {analysis.ms} ms. Each name shows the rule that made it; "human" names
					were written by hand.
				</p>
				<dl class="mt-3 grid grid-cols-[auto_auto] justify-start gap-x-6 gap-y-0.5 text-sm">
					{#each NAME_TABLES as [key, title] (key)}
						<dt class="text-stone-500">{title}</dt>
						<dd>{countNamed(analysis.names[key])} / {analysis.names[key].length} named</dd>
					{/each}
				</dl>
				<ul class="mt-4 space-y-1.5 text-sm">
					{#each SAMPLE_EVENTS.filter((i) => i < analysis.names.events.length) as i (i)}
						{@const n = analysis.names.events[i]}
						<li class="flex items-baseline gap-3">
							<span class="w-10 shrink-0 text-right text-stone-400">{i}</span>
							<Addr file={itemFileOffset(rom.eventScript, i)} mode={info.mode} />
							<span class="min-w-0 flex-1 break-words sm:flex-none sm:truncate" title={n ? n.why : undefined}>{n ? n.text : label(rom, 'eventScript', i)}</span>
							{#if n}
								<span
									class="shrink-0 rounded px-1.5 text-xs {n.tier === 'human'
										? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
										: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'}">{n.tier}</span
								>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</main>
