import { json, error } from '@sveltejs/kit';
import { stripe } from '$lib/server/stripe';
import { STRIPE_WEBHOOK_SECRET, SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { createClient } from '@supabase/supabase-js';
import type { RequestHandler } from './$types';
import type Stripe from 'stripe';

interface StripeSubData {
	id: string;
	status: string;
	current_period_end: number;
	metadata: Record<string, string>;
	items: { data: Array<{ price: { recurring?: { interval: string } | null } }> };
}

function getServiceClient() {
	return createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
}

export const POST: RequestHandler = async ({ request }) => {
	const body = await request.text();
	const sig = request.headers.get('stripe-signature');

	if (!sig) {
		error(400, 'Missing signature');
	}

	let event: Stripe.Event;
	try {
		event = stripe.webhooks.constructEvent(body, sig, STRIPE_WEBHOOK_SECRET);
	} catch (err) {
		console.error('Webhook signature verification failed:', err);
		error(400, 'Invalid signature');
	}

	const supabase = getServiceClient();

	try {
		switch (event.type) {
			case 'checkout.session.completed': {
				const session = event.data.object as Stripe.Checkout.Session;
				const userId = session.metadata?.user_id;
				if (!userId || !session.subscription || !session.customer) break;

				const subscription = (await stripe.subscriptions.retrieve(
					session.subscription as string
				)) as unknown as StripeSubData;

				const plan =
					subscription.items.data[0]?.price.recurring?.interval === 'year'
						? 'annual'
						: 'monthly';

				await supabase.from('subscriptions').upsert(
					{
						user_id: userId,
						stripe_customer_id: session.customer as string,
						stripe_subscription_id: subscription.id,
						status: 'active',
						plan,
						current_period_end: new Date(
							subscription.current_period_end * 1000
						).toISOString(),
						updated_at: new Date().toISOString()
					},
					{ onConflict: 'user_id' }
				);

				break;
			}

			case 'customer.subscription.updated': {
				const subscription = event.data.object as unknown as StripeSubData;
				const userId = subscription.metadata?.user_id;
				if (!userId) break;

				const status =
					subscription.status === 'active'
						? 'active'
						: subscription.status === 'past_due'
							? 'past_due'
							: 'canceled';

				const plan =
					subscription.items.data[0]?.price.recurring?.interval === 'year'
						? 'annual'
						: 'monthly';

				await supabase.from('subscriptions').upsert(
					{
						user_id: userId,
						stripe_subscription_id: subscription.id,
						status,
						plan,
						current_period_end: new Date(
							subscription.current_period_end * 1000
						).toISOString(),
						updated_at: new Date().toISOString()
					},
					{ onConflict: 'user_id' }
				);

				break;
			}

			case 'customer.subscription.deleted': {
				const subscription = event.data.object as unknown as StripeSubData;
				const userId = subscription.metadata?.user_id;
				if (!userId) break;

				await supabase
					.from('subscriptions')
					.update({
						status: 'canceled',
						updated_at: new Date().toISOString()
					})
					.eq('user_id', userId);

				break;
			}
		}
	} catch (err) {
		console.error('Webhook handler error:', err);
	}

	return json({ received: true });
};
