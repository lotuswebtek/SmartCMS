# SmartCMS deployment

## Vercel Hobby project

1. Import the Git repository into Vercel.
2. Keep the Hobby plan for launch.
3. Set the framework to Next.js and the install command to `pnpm install`.
4. Build with `pnpm build`. The build generates the Prisma client, then compiles the app.

## Domains

Use two domains on Vercel nameservers:

- Platform domain, for example `smartcms.com`, plus `app.smartcms.com` for the dashboard.
- Sites domain, for example `smartcms.site`, plus a wildcard `*.smartcms.site` for published websites.

Local development uses `localhost`, `app.localhost`, and `<name>.localhost`.

## Environment variables

Set these in Vercel for Production and Preview:

- `DATABASE_URL`
- `DIRECT_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `CLERK_WEBHOOK_SECRET`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_URL`
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_MEDIA`
- `R2_BUCKET_BACKUP`
- `R2_PUBLIC_URL`
- `PLATFORM_DOMAIN`
- `SITES_DOMAIN`
- `CRON_SECRET`
- `BACKUP_ENCRYPTION_KEY`

Never commit real values.

## Neon

1. Create the production database through the Vercel Marketplace.
2. Use the pooled URL for `DATABASE_URL` and the direct URL for `DIRECT_URL`.
3. Run `pnpm prisma migrate deploy` against production before the first launch, and on later schema changes.

## Clerk production

1. Create a production Clerk instance.
2. Add the platform domain, `app` subdomain, and allowed redirect URLs.
3. Enable email verification and Google login.
4. Point the webhook at `https://app.<platform-domain>/api/webhooks/clerk`.

## Cloudflare R2

1. Create media and backup buckets.
2. Allow public reads for media if `R2_PUBLIC_URL` is used.
3. Set CORS so the dashboard origin can upload if direct browser uploads are added later. Current uploads go through the server.

## GitHub Actions secrets

- `APP_URL`
- `CRON_SECRET`

These call `/api/cron/backup`, `/api/cron/media-backup`, `/api/cron/cleanup`, and `/api/cron/publish-posts`.
