<script lang="ts">
	let loading = $state<'monthly' | 'annual' | null>(null);
	let error = $state<string | null>(null);

	const FEATURES = [
		{ icon: '✨', text: 'Premium Feature One' },
		{ icon: '🚀', text: 'Premium Feature Two' },
		{ icon: '📊', text: 'Premium Feature Three' },
		{ icon: '🔒', text: 'Premium Feature Four' },
		{ icon: '⚡', text: 'Priority support' }
	];

	async function startCheckout(plan: 'monthly' | 'annual') {
		loading = plan;
		error = null;
		try {
			const res = await fetch('/api/stripe/checkout', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ plan })
			});
			const data = await res.json();
			if (!res.ok || !data.url) {
				error = 'Something went wrong. Please try again.';
				loading = null;
				return;
			}
			window.location.href = data.url;
		} catch {
			error = 'Something went wrong. Please try again.';
			loading = null;
		}
	}
</script>

<svelte:head>
	<title>Upgrade — [Boiler]</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-br from-stone-50 via-white to-stone-50 dark:from-stone-950 dark:via-stone-900 dark:to-stone-950 pb-16">
	<div class="max-w-md mx-auto px-4 pt-8">
		<!-- Back link -->
		<a
			href="/dashboard"
			class="inline-flex items-center gap-1.5 text-sm text-stone-400 dark:text-stone-500 hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors mb-8"
		>
			<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
			</svg>
			Back
		</a>

		<!-- Header -->
		<div class="text-center mb-8">
			<h1 class="text-2xl font-bold bg-gradient-to-r from-emerald-500 to-emerald-700 bg-clip-text text-transparent mb-2">
				[Boiler] Pro
			</h1>
			<p class="text-stone-500 dark:text-stone-400 text-sm leading-relaxed">
				Unlock the full potential of [Boiler].
			</p>
		</div>

		<!-- Feature list -->
		<div class="bg-white/90 dark:bg-stone-900/90 backdrop-blur rounded-2xl border border-stone-100 dark:border-stone-800 shadow-md p-5 mb-5">
			<ul class="space-y-3">
				{#each FEATURES as f}
					<li class="flex items-center gap-3 text-sm text-stone-700 dark:text-stone-300">
						<span class="text-base w-6 text-center shrink-0">{f.icon}</span>
						{f.text}
					</li>
				{/each}
			</ul>
		</div>

		<!-- Annual card -->
		<div class="bg-white/90 dark:bg-stone-900/90 backdrop-blur rounded-2xl border-2 border-emerald-400 dark:border-emerald-700 shadow-lg shadow-emerald-100/50 dark:shadow-emerald-900/20 p-5 mb-3 relative overflow-hidden">
			<span class="absolute top-3 right-3 text-[10px] font-bold bg-gradient-to-r from-emerald-500 to-emerald-700 text-white px-2.5 py-0.5 rounded-full">
				BEST VALUE
			</span>
			<div class="mb-4">
				<div class="flex items-baseline gap-1.5">
					<span class="text-3xl font-bold tabular-nums text-stone-800 dark:text-stone-50">$29.99</span>
					<span class="text-sm text-stone-400 dark:text-stone-500">/ year</span>
				</div>
				<p class="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
					Under $2.50/month — less than a coffee
				</p>
			</div>
			<button
				onclick={() => startCheckout('annual')}
				disabled={loading !== null}
				class="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-700 text-white text-sm font-semibold shadow-sm hover:opacity-90 transition-opacity active:scale-[0.98] disabled:opacity-60"
			>
				{loading === 'annual' ? 'Redirecting…' : 'Get [Boiler] Pro — Annual'}
			</button>
		</div>

		<!-- Monthly card -->
		<div class="bg-white/90 dark:bg-stone-900/90 backdrop-blur rounded-2xl border border-stone-100 dark:border-stone-800 shadow-md p-5 mb-5">
			<div class="mb-4">
				<div class="flex items-baseline gap-1.5">
					<span class="text-2xl font-bold tabular-nums text-stone-700 dark:text-stone-300">$3.99</span>
					<span class="text-sm text-stone-400 dark:text-stone-500">/ month</span>
				</div>
				<p class="text-xs text-stone-400 dark:text-stone-500 mt-0.5">Cancel anytime</p>
			</div>
			<button
				onclick={() => startCheckout('monthly')}
				disabled={loading !== null}
				class="w-full py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-transparent text-stone-600 dark:text-stone-300 text-sm font-semibold hover:border-emerald-300 dark:hover:border-emerald-700 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors active:scale-[0.98] disabled:opacity-60"
			>
				{loading === 'monthly' ? 'Redirecting…' : 'Start Monthly'}
			</button>
		</div>

		{#if error}
			<p class="text-center text-sm text-red-500 mb-4">{error}</p>
		{/if}

		<p class="text-center text-xs text-stone-300 dark:text-stone-600">
			Secure checkout via Stripe · Your data is always yours
		</p>
	</div>
</div>
