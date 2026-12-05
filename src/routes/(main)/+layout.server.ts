import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	// Allow demo mode to bypass auth
	if (url.searchParams.get('demo') === 'true') {
		return { user: { email: 'demo@example.com' } };
	}

	if (!locals.user) {
		redirect(303, '/');
	}

	return {
		user: locals.user
	};
};
