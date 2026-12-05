<script lang="ts">
	import { romStore } from '$lib/stores/rom';

	let dragging = $state(false);
	let input: HTMLInputElement;

	function pick(files: FileList | null | undefined) {
		const file = files?.[0];
		if (file) romStore.openFile(file);
	}
</script>

<div
	role="button"
	tabindex="0"
	class="rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-500
		{dragging
		? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
		: 'border-stone-300 dark:border-stone-700 hover:border-emerald-400'}"
	onclick={() => input.click()}
	onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && input.click()}
	ondragover={(e) => {
		e.preventDefault();
		dragging = true;
	}}
	ondragleave={() => (dragging = false)}
	ondrop={(e) => {
		e.preventDefault();
		dragging = false;
		pick(e.dataTransfer?.files);
	}}
>
	<p class="text-lg font-semibold text-stone-800 dark:text-stone-100">Open a Final Fantasy V ROM</p>
	<p class="mt-1 text-sm text-stone-500">Drop a .sfc / .smc file here, or click to choose one.</p>
	<p class="mt-4 text-xs text-stone-400">
		The file is read in this browser tab and never uploaded. RPGe and hacks built on it both work.
	</p>
	<input
		bind:this={input}
		type="file"
		accept=".sfc,.smc,.bin"
		class="hidden"
		onchange={(e) => pick(e.currentTarget.files)}
	/>
</div>
