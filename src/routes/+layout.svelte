<script lang="ts">
	import '../app.css';
	import Toast from '$lib/components/Toast.svelte';
	import NavHeader from '$lib/components/NavHeader.svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();
</script>

<svelte:head>
	<title>ff5kit</title>
	<meta name="description" content="Browse and cross-reference Final Fantasy V ROM data in your browser." />
</svelte:head>

<Toast />

<div class="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
	<NavHeader />
	{@render children()}
</div>
