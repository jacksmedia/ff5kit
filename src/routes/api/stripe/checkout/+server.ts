import { json, error } from '@sveltejs/kit';
import { stripe } from '$lib/server/stripe';
import { STRIPE_PRICE_MONTHLY, STRIPE_PRICE_ANNUAL } from '$env/static/private';
import { PUBLIC_SITE_URL } from '$env/static/public';
import type { RequestHandler } from './$types';

const PRICE_IDS: Record<string, string> = {
	monthly: STRIPE_PRICE_MONTHLY,
	annual: STRIPE_PRICE_ANNUAL
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const user = locals.user;
	if (!user) {
		error(401, 'Unauthorized');
	}

	const body = await request.json();
	const plan: string = body.plan ?? 'annual';

	const priceId = PRICE_IDS[plan];
	if (!priceId) {
		error(400, 'Invalid plan');
	}

	// Check for existing customer
	const { data: existingSub } = await locals.supabase
		.from('subscriptions')
		.select('stripe_customer_id')
		.eq('user_id', user.id)
		.maybeSingle();

	try {
		const session = await stripe.checkout.sessions.create({
			mode: 'subscription',
			line_items: [{ price: priceId, quantity: 1 }],
			success_url: `${PUBLIC_SITE_URL}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
			cancel_url: `${PUBLIC_SITE_URL}/upgrade`,
			metadata: { user_id: user.id },
			subscription_data: { metadata: { user_id: user.id } },
			...(existingSub?.stripe_customer_id?.startsWith('cus_')
				? { customer: existingSub.stripe_customer_id }
				: { customer_email: user.email })
		});

		return json({ url: session.url });
	} catch (err) {
		console.error('Stripe checkout error:', err);
		error(500, 'Failed to create checkout session');
	}
};
