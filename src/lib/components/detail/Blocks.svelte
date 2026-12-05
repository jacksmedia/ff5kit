<script lang="ts">
	import EntityLink from '$lib/components/EntityLink.svelte';
	import type { Block } from '$lib/crawl/facts.ts';

	let { blocks }: { blocks: Block[] } = $props();
	const DIR = ['up', 'right', 'down', 'left'];
	const hex = (n: number, w = 4) => '$' + (n ?? 0).toString(16).toUpperCase().padStart(w, '0');
</script>

<ol class="space-y-2">
	{#each blocks as b, i (i)}
		<li class="rounded-lg border border-stone-100 p-2 dark:border-stone-800">
			{#if b.conditions.length}
				<span class="text-stone-500">If</span>
				{#each b.conditions as c, j (j)}
					{#if j > 0}<span class="text-stone-500"> and </span>{/if}
					{#if c.kind === 'switch'}
						<EntityLink ref={{ kind: 'switch', id: c.id }} /> is <strong class={c.state === 'ON' ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-600 dark:text-stone-300'}>{c.state}</strong>
					{:else if c.kind === 'direction'}
						facing {DIR[c.direction] ?? c.direction}
					{:else if c.kind === 'button'}
						the A button is pressed
					{:else}
						<span class="font-mono text-xs">RAM {hex(c.ram)} {c.op} {hex(c.value, 2)}</span>
					{/if}
				{/each}
				<span class="text-stone-500">, run</span>
			{:else}
				<span class="text-stone-500">Otherwise run</span>
			{/if}
			{#if b.event === 0}
				nothing (event 0)
			{:else}
				<EntityLink ref={{ kind: 'event', id: b.event }} showId />
			{/if}
		</li>
	{/each}
</ol>
