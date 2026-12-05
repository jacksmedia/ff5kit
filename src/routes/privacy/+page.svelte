<script lang="ts">
	const today = new Date().toLocaleDateString();
</script>

<svelte:head>
	<title>Privacy Policy — [Boiler]</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-br from-stone-50 via-white to-stone-50 dark:from-stone-950 dark:via-stone-900 dark:to-stone-950 pb-16">
	<div class="max-w-2xl mx-auto px-4 pt-8">
		<a
			href="/"
			class="inline-flex items-center gap-1.5 text-sm text-stone-400 dark:text-stone-500 hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors mb-8"
		>
			<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
			</svg>
			Back
		</a>

		<h1 class="text-3xl font-bold text-stone-800 dark:text-stone-50 mb-8">
			Privacy Policy
		</h1>

		<div class="prose prose-stone dark:prose-invert max-w-none">
			<p class="text-stone-600 dark:text-stone-400">
				Last updated: {today}
			</p>

			<h2 class="text-xl font-semibold text-stone-800 dark:text-stone-50 mt-8 mb-4">
				1. Information We Collect
			</h2>
			<p class="text-stone-600 dark:text-stone-400 mb-4">
				We collect information you provide directly to us, including your email address
				when you create an account, and any data you input into the application.
			</p>

			<h2 class="text-xl font-semibold text-stone-800 dark:text-stone-50 mt-8 mb-4">
				2. How We Use Your Information
			</h2>
			<p class="text-stone-600 dark:text-stone-400 mb-4">
				We use the information we collect to provide, maintain, and improve our services,
				process transactions, and communicate with you about your account.
			</p>

			<h2 class="text-xl font-semibold text-stone-800 dark:text-stone-50 mt-8 mb-4">
				3. Data Security
			</h2>
			<p class="text-stone-600 dark:text-stone-400 mb-4">
				We implement appropriate security measures to protect your personal information.
				Your data is stored securely using industry-standard encryption.
			</p>

			<h2 class="text-xl font-semibold text-stone-800 dark:text-stone-50 mt-8 mb-4">
				4. Your Rights
			</h2>
			<p class="text-stone-600 dark:text-stone-400 mb-4">
				You have the right to access, update, or delete your personal information at any time
				through your account settings. You may also contact us to exercise these rights.
			</p>

			<h2 class="text-xl font-semibold text-stone-800 dark:text-stone-50 mt-8 mb-4">
				5. Contact Us
			</h2>
			<p class="text-stone-600 dark:text-stone-400 mb-4">
				If you have any questions about this Privacy Policy, please contact us at
				privacy@example.com.
			</p>
		</div>
	</div>
</div>
