<!--
	An address you can hover (or Tab to) for its SNES address, file offset and mirrors.
	Pass either `file` (a file offset) or `snes` (a CPU address).
-->
<script lang="ts">
	import {
		addressInfo,
		formatFile,
		formatSnes,
		snesToFile,
		type MapMode
	} from '$lib/rom/address.ts';

	interface Props {
		file?: number;
		snes?: number;
		mode?: MapMode;
		/** Show the file offset instead of the SNES address as the visible text. */
		showFile?: boolean;
	}

	let { file, snes, mode = 'hiROM', showFile = false }: Props = $props();

	const id = `addr-${Math.random().toString(36).slice(2, 9)}`;
	let open = $state(false);
	let copied = $state('');

	const fileOffset = $derived(file ?? (snes !== undefined ? snesToFile(snes, mode) : null));
	const info = $derived(fileOffset === null ? null : addressInfo(fileOffset, mode));
	const mapNote = $derived(
		mode === 'hiROM'
			? 'HiROM: banks $C0–$FF hold the ROM in order, so file offset = address − $C00000.'
			: 'LoROM: each bank holds 32 KB at $8000–$FFFF, so banks are packed back to back in the file.'
	);

	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
		copied = text;
		setTimeout(() => (copied = ''), 1200);
	}
</script>

{#if info}
	<span class="relative inline-block">
		<button
			type="button"
			class="font-mono text-[0.95em] text-emerald-700 dark:text-emerald-400 underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-emerald-500 rounded-sm"
			aria-describedby={open ? id : undefined}
			onmouseenter={() => (open = true)}
			onmouseleave={() => (open = false)}
			onfocus={() => (open = true)}
			onblur={() => (open = false)}
			onkeydown={(e) => e.key === 'Escape' && (open = false)}
			onclick={() => copy(showFile ? formatFile(info.fileOffset) : formatSnes(info.snes))}
		>
			{showFile ? formatFile(info.fileOffset) : formatSnes(info.snes)}
		</button>
		{#if open}
			<span
				{id}
				role="tooltip"
				class="absolute left-0 top-full z-40 mt-1 w-72 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-3 text-left text-xs shadow-lg animate-fade-in"
			>
				<span class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
					<span class="text-stone-500">SNES address</span>
					<span class="font-mono">{formatSnes(info.snes)}</span>
					<span class="text-stone-500">File offset</span>
					<span class="font-mono">{formatFile(info.fileOffset)}</span>
					<span class="text-stone-500">Mirrors</span>
					<span class="font-mono">{info.mirrors.map(formatSnes).join('  ')}</span>
				</span>
				<span class="mt-2 block text-stone-500 leading-snug">{mapNote}</span>
				<span class="mt-1 block text-stone-400">
					{copied ? `Copied ${copied}` : 'Click to copy'}
				</span>
			</span>
		{/if}
	</span>
{:else}
	<span class="font-mono text-stone-400" title="Not a ROM address in this map mode">
		{snes !== undefined ? formatSnes(snes) : '?'}
	</span>
{/if}
