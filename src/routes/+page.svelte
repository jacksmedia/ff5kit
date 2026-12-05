<script lang="ts">
	import LoginForm from '$lib/components/LoginForm.svelte';
</script>

<svelte:head>
	<title>[Boiler] — Your App Tagline</title>
	<meta name="description" content="A brief description of what your app does." />
</svelte:head>

<div class="min-h-screen bg-gradient-to-br from-stone-50 via-white to-stone-50 dark:from-stone-950 dark:via-stone-900 dark:to-stone-950">
	<!-- Hero Section -->
	<div class="container mx-auto px-4 pt-12 min-[400px]:pt-20 pb-8 min-[400px]:pb-12">
		<div class="max-w-4xl mx-auto">
			<div class="text-center mb-12 min-[400px]:mb-16">
				<h1 class="text-4xl min-[400px]:text-6xl font-bold text-emerald-600 dark:text-emerald-400 mb-4 min-[400px]:mb-6">
					[Boiler]
				</h1>
				<p class="text-base min-[400px]:text-xl text-stone-600 dark:text-stone-400">
					Your tagline goes here. Make it memorable.
				</p>
			</div>

			<!-- Feature Cards -->
			<div class="grid md:grid-cols-3 gap-4 min-[400px]:gap-8 mb-12 min-[400px]:mb-16">
				<div class="bg-white dark:bg-stone-900 rounded-xl p-4 min-[400px]:p-6 shadow">
					<h3 class="text-lg min-[400px]:text-xl font-semibold mb-1 min-[400px]:mb-2 dark:text-stone-50">
						Feature One
					</h3>
					<p class="text-sm min-[400px]:text-base text-stone-600 dark:text-stone-400">
						Describe your first key feature here. Keep it concise and benefit-focused.
					</p>
				</div>

				<div class="bg-white dark:bg-stone-900 rounded-xl p-4 min-[400px]:p-6 shadow">
					<h3 class="text-lg min-[400px]:text-xl font-semibold mb-1 min-[400px]:mb-2 dark:text-stone-50">
						Feature Two
					</h3>
					<p class="text-sm min-[400px]:text-base text-stone-600 dark:text-stone-400">
						Describe your second key feature here. Focus on user value.
					</p>
				</div>

				<div class="bg-white dark:bg-stone-900 rounded-xl p-4 min-[400px]:p-6 shadow">
					<h3 class="text-lg min-[400px]:text-xl font-semibold mb-1 min-[400px]:mb-2 dark:text-stone-50">
						Feature Three
					</h3>
					<p class="text-sm min-[400px]:text-base text-stone-600 dark:text-stone-400">
						Describe your third key feature here. What makes you different?
					</p>
				</div>
			</div>

			<!-- Auth Card -->
			<div class="max-w-md mx-auto">
				<LoginForm />
			</div>
		</div>
	</div>

	<!-- Footer -->
	<footer class="text-center py-8 text-stone-500 dark:text-stone-500 text-sm">
		<p>Start using [Boiler] today</p>
	</footer>
</div>
