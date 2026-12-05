<script lang="ts">
	import { tierInfo } from '$lib/tiers.ts';

	let { tier }: { tier: string } = $props();
	const info = $derived(tierInfo(tier));
	const STYLE: Record<string, string> = {
		yours: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
		human: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
		strong: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200',
		medium: 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400',
		weak: 'border border-dashed border-stone-300 text-stone-500 dark:border-stone-700 dark:text-stone-400',
		none: 'border border-dashed border-stone-300 text-stone-400 dark:border-stone-700 dark:text-stone-500'
	};
</script>

<span
	class="inline-block shrink-0 whitespace-nowrap rounded px-1.5 text-xs leading-5 {STYLE[info.strength]}"
	title={info.description}>{info.label}</span
>
