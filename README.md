# [Boiler] — SvelteKit Edition

A production-ready SvelteKit 2 boilerplate with Supabase auth, Stripe billing, and an Emerald/Stone design system.

## Why SvelteKit?

- **Simpler mental model** — No useState/useEffect ceremony; reactive by default
- **Smaller bundles** — Compiles away the framework
- **Deploy anywhere** — Cloudflare, Netlify, Deno, Vercel, plain Node
- **Less ecosystem churn** — Stable APIs, opt-in updates

## Features

- **Authentication**: Supabase Auth with email/password and magic links
- **Billing**: Stripe subscriptions with checkout, portal, and webhooks
- **Design System**: Tailwind 4 with CSS variables, dark mode, and animations
- **Demo Mode**: `?demo=true` query param for promotional screenshots
- **Paywall**: `<ProGate>` component with 7-day grace period
- **Rate Limiting**: In-memory rate limiter for API routes

## Quick Start

```bash
cd boiler-sk
npm install

# Set up environment
cp .env.example .env
# Edit .env with your Supabase and Stripe keys

# Run dev server
npm run dev
```

## Environment Variables

Create `.env` with:

```env
# Supabase
PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_MONTHLY=price_...
STRIPE_PRICE_ANNUAL=price_...

# App
PUBLIC_SITE_URL=http://localhost:5173
```

## Supabase Setup

Create a `subscriptions` table:

```sql
create table subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text default 'free',
  plan text,
  current_period_end timestamptz,
  updated_at timestamptz default now()
);

alter table subscriptions enable row level security;

create policy "Users can read own subscription"
  on subscriptions for select
  using (auth.uid() = user_id);
```

## Project Structure

```
src/
├── routes/
│   ├── +layout.svelte          # Root layout
│   ├── +page.svelte             # Landing page
│   ├── (main)/                  # Auth-protected routes
│   │   ├── +layout.svelte       # NavHeader wrapper
│   │   ├── dashboard/           # Main dashboard
│   │   └── settings/            # Settings + billing
│   ├── api/stripe/              # Stripe API routes
│   ├── auth/callback/           # OAuth callback
│   ├── upgrade/                 # Pricing page
│   └── privacy/                 # Privacy policy
├── lib/
│   ├── components/              # Svelte components
│   │   ├── ui/                  # Button, Modal
│   │   ├── NavHeader.svelte
│   │   ├── ProGate.svelte
│   │   └── Toast.svelte
│   ├── stores/                  # Svelte stores
│   │   ├── subscription.ts
│   │   ├── theme.ts
│   │   └── toast.ts
│   ├── server/                  # Server-only code
│   │   ├── stripe.ts
│   │   └── rate-limit.ts
│   └── supabase.ts              # Supabase clients
├── hooks.server.ts              # Server hooks (auth)
├── app.css                      # Global styles
├── app.html                     # HTML shell
└── app.d.ts                     # TypeScript declarations
```

## Key Differences from React/Next.js

| React/Next.js | SvelteKit |
|---------------|-----------|
| `useState`, `useEffect` | `$state`, `$effect`, or just `let` |
| `useContext` | Svelte stores |
| `page.tsx` | `+page.svelte` |
| `layout.tsx` | `+layout.svelte` |
| API routes in `app/api/` | `+server.ts` files |
| `useRouter` | `goto()` from `$app/navigation` |
| Server Components | `+page.server.ts` load functions |

## Customization

### Branding

1. Find-replace `[Boiler]` with your app name
2. Update `theme-color` in `app.html`
3. Add favicon to `static/`

### Colors

Edit CSS variables in `app.css` to change the Emerald/Stone palette.

## Deployment

SvelteKit adapters make deployment flexible:

```bash
# Auto-detect (Vercel, Netlify, Cloudflare)
npm run build

# Or install a specific adapter:
npm install @sveltejs/adapter-cloudflare
# Then update svelte.config.js
```

## Commands

```bash
npm run dev      # Start dev server (port 5173)
npm run build    # Production build
npm run preview  # Preview production build
npm run check    # TypeScript check
```

## License

MIT — use freely for your projects.
