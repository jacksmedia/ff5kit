<script lang="ts">
	import NavHeader from '$lib/components/NavHeader.svelte';
	import { subscription } from '$lib/stores/subscription';
	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();

	onMount(() => {
		subscription.load();
	});
</script>

<NavHeader />
{@render children()}
