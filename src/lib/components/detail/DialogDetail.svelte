<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import EntityLink from '$lib/components/EntityLink.svelte';
	import Section from './Section.svelte';
	import { characterNames, dialogLines } from '$lib/crawl/text.ts';
	import type { Analysis } from '$lib/crawl/analyze.ts';

	let { id, analysis, rom }: { id: number; analysis: Analysis; rom: any } = $props();
	const unreliable = $derived(analysis.unreliable);
	const raw = $derived.by(() => {
		try {
			return String(rom.dialog.item(id).text ?? '');
		} catch {
			return '';
		}
	});
	const text = $derived(dialogLines(raw, characterNames(rom)));
	const shownBy = $derived(analysis.facts.dialogShownBy.get(id) ?? []);
</script>

{#if unreliable.has('dialog')}
	<p class="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
		This hack moved the dialog table without the app following it, so this text may be wrong.
	</p>
{/if}
<Section title="Text">
	<p class="whitespace-pre-wrap leading-relaxed">{text}</p>
	<details class="mt-3 text-xs text-stone-500">
		<summary class="cursor-pointer">As ff6tools decodes it, with control codes</summary>
		<p class="mt-1 whitespace-pre-wrap break-all font-mono">{raw}</p>
	</details>
</Section>
<Section title="Shown by" count={shownBy.length} empty="No event or NPC found that shows it. It may be shown by code or by an NPC dialog event.">
	<ul class="space-y-1">
		{#each shownBy as s, i (i)}
			<li>{s.kind === 'event' ? 'Event' : 'NPC'} <EntityLink ref={{ kind: s.kind, id: s.id }} showId /></li>
		{/each}
	</ul>
</Section>
