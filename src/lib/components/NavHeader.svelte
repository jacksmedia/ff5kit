<script lang="ts">
	import { page } from '$app/stores';

	type Page = 'dashboard' | 'settings';

	const navItems: { page: Page; href: string; label: string }[] = [
		{ page: 'dashboard', href: '/dashboard', label: 'Dashboard' },
		{ page: 'settings', href: '/settings', label: 'Settings' }
	];

	let currentPage = $derived.by(() => {
		if ($page.url.pathname === '/settings') return 'settings';
		return 'dashboard';
	});
</script>

<header class="sticky top-0 z-40 bg-white/80 dark:bg-stone-900/80 backdrop-blur-md border-b border-stone-100 dark:border-stone-800">
	<div class="max-w-2xl mx-auto px-4">
		<div class="flex items-center justify-between h-14">
			<a href="/dashboard" class="text-lg font-bold text-emerald-600 dark:text-emerald-400">
				[Boiler]
			</a>

			<nav class="flex items-center gap-1">
				{#each navItems as item}
					<a
						href={item.href}
						class="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors {currentPage === item.page
							? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
							: 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'}"
					>
						{item.label}
					</a>
				{/each}
			</nav>
		</div>
	</div>
</header>
