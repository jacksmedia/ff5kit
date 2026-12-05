<!-- The open ROM: what it is, how it was read, and where its main tables are. -->
<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import Addr from '$lib/components/Addr.svelte';
	import { formatFile, formatSnes } from '$lib/rom/address.ts';
	import { summarize } from '$lib/rom/objects.ts';
	import type { RomInfo } from '$lib/rom/load.ts';

	let { rom, info }: { rom: any; info: RomInfo } = $props();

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
</script>

	<section class="p-5 pt-1">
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

	<section class="border-t border-stone-100 p-5 dark:border-stone-800">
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

