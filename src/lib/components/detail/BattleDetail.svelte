<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import EntityLink from '$lib/components/EntityLink.svelte';
	import Section from './Section.svelte';
	import type { Analysis } from '$lib/crawl/analyze.ts';

	let { id, analysis, rom }: { id: number; analysis: Analysis; rom: any } = $props();
	const unreliable = $derived(analysis.unreliable);
	const val = (o: any, k: string): number => {
		const p = o?.[k];
		return typeof p === 'object' && p !== null ? Number(p.value ?? 0) : Number(p ?? 0);
	};
	const monsterName = (mid: number) => {
		if (unreliable.has('monsterName')) return `Monster ${mid}`;
		try {
			return String(rom.monsterName.item(mid).text ?? '').trim() || `Monster ${mid}`;
		} catch {
			return `Monster ${mid}`;
		}
	};
	// An event battle group holds two formations; the game picks one.
	const formations = $derived.by(() => {
		const g = rom.battleGroupEvent?.item(id);
		if (!g) return [];
		return [1, 2].map((k) => {
			const fid = val(g, `battle${k}`);
			const b = rom.battleProperties?.item(fid);
			const boss = b ? (val(b, 'flags') & 0x20) !== 0 : false;
			const monsters: string[] = [];
			for (let n = 1; n <= 8 && b; n++) {
				if (!val(b, `monster${n}Present`)) continue;
				let mid = boss ? val(b, `monster${n}Boss`) : val(b, `monster${n}`);
				if (boss && mid < 0x100) mid += 0x100;
				monsters.push(monsterName(mid));
			}
			return { fid, boss, monsters };
		});
	});
	const users = $derived(analysis.facts.events.filter((e) => e.battles.includes(id)).map((e) => e.id));
</script>

<Section title="Formations" count={formations.length}>
	<ul class="space-y-1">
		{#each formations as f, i (i)}
			<li>
				Formation {f.fid}{#if f.boss}<span class="ml-1 text-xs text-stone-500">(boss)</span>{/if}:
				{f.monsters.length ? f.monsters.join(', ') : 'no monsters'}
			</li>
		{/each}
	</ul>
</Section>
<Section title="Fought in" count={users.length} empty="No event starts this battle.">
	<ul class="space-y-1">{#each users as u (u)}<li><EntityLink ref={{ kind: 'event', id: u }} showId /></li>{/each}</ul>
</Section>
