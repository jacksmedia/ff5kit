<script lang="ts">
	import { base } from '$app/paths';
	import { searchIndex } from '$lib/stores/search';
	import { defaultName, refHref, type Ref } from '$lib/entities.ts';
	import { tierInfo } from '$lib/tiers.ts';

	let { ref, showId = false }: { ref: Ref; showId?: boolean } = $props();
	const entry = $derived($searchIndex?.get(ref));
	const title = $derived(entry?.title ?? defaultName(ref));
</script>

<a
	href="{base}{refHref(ref)}"
	class="text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:decoration-emerald-600 dark:text-emerald-400 dark:decoration-emerald-800"
	title={entry ? `${defaultName(ref)} · ${tierInfo(entry.tier).description}` : undefined}
	>{title}</a
>{#if showId}<span class="ml-1 text-xs text-stone-400">{ref.kind} {ref.id}</span>{/if}
