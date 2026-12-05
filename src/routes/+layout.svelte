<script lang="ts">
	import '../app.css';
	import Toast from '$lib/components/Toast.svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();
</script>

<svelte:head>
	<title>[Boiler]</title>
</svelte:head>

<Toast />

{@render children()}
