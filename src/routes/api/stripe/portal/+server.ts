import { json, error } from '@sveltejs/kit';
import { stripe } from '$lib/server/stripe';
import { PUBLIC_SITE_URL } from '$env/static/public';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals }) => {
	const user = locals.user;
	if (!user) {
		error(401, 'Unauthorized');
	}

	const { data: sub } = await locals.supabase
		.from('subscriptions')
		.select('stripe_customer_id')
		.eq('user_id', user.id)
		.maybeSingle();

	if (!sub?.stripe_customer_id) {
		error(404, 'No subscription found');
	}

	try {
		const portalSession = await stripe.billingPortal.sessions.create({
			customer: sub.stripe_customer_id,
			return_url: `${PUBLIC_SITE_URL}/settings`
		});

		return json({ url: portalSession.url });
	} catch (err) {
		console.error('Stripe portal error:', err);
		error(500, 'Failed to create portal session');
	}
};
