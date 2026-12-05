import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, locals }) => {
	const code = url.searchParams.get('code');

	if (code) {
		const { data, error } = await locals.supabase.auth.exchangeCodeForSession(code);

		if (!error && data.session) {
			redirect(303, '/dashboard');
		}
	}

	redirect(303, '/?error=auth_failed');
};
