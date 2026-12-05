<script lang="ts">
	import { toast } from '$lib/stores/toast';
</script>

{#if $toast}
	<div class="fixed top-4 left-1/2 -translate-x-1/2 z-50">
		<div
			role={$toast.type === 'error' ? 'alert' : 'status'}
			aria-live={$toast.type === 'error' ? 'assertive' : 'polite'}
			class="animate-fade-in px-6 py-3 rounded-xl font-semibold text-sm shadow-lg text-center whitespace-pre-line {$toast.type === 'error' ? 'bg-red-500 text-white' : 'bg-emerald-600 text-white'}"
		>
			{$toast.message}
		</div>
	</div>
{/if}
