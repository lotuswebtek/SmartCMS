# SmartCMS

SmartCMS is a free, WordPress-style website builder. Anyone aged 16 or over can sign up, choose a template, edit a site, write blog posts, and publish on a free subdomain after a one-time review.

This repository currently contains Prompts 1–22: project setup, the database schema, Clerk sign-up and sign-in, consent, roles, account settings, website collaborators, the user dashboard, website creation and management, the template library, page management, the media library, the simple content editor, blog management, the GrapesJS visual editor, menus, publishing, the first-publication review queue, SEO and site settings, abuse moderation and fair-use limits, privacy, backups, and scheduled jobs, the marketing site and dashboard UI, security and free-plan hardening, acceptance tests, and deployment handover.

The full product requirements are in [`docs/PRD.md`](docs/PRD.md).

## Stack

- Next.js App Router, React, TypeScript (strict)
- Node.js Route Handlers and Server Actions on Vercel Functions
- PostgreSQL on Neon, accessed with Prisma
- Tailwind CSS
- Clerk for sign-up and sign-in
- Cloudflare R2 for media and backups
- Vercel Hobby for hosting

Next.js 16 names the request router **Proxy** (`src/proxy.ts`). That file is the hostname middleware described in the PRD.

## Local setup

1. Install Node.js 22 or later and pnpm 9.
2. Copy the example environment file and fill in real values when you have them:

```bash
copy .env.example .env.local
```

On macOS or Linux, use `cp .env.example .env.local`.

3. Start PostgreSQL, then install dependencies, migrate, and seed:

```bash
docker run -d --name smartcms-postgres -e POSTGRES_USER=smartcms -e POSTGRES_PASSWORD=smartcms -e POSTGRES_DB=smartcms -p 5432:5432 postgres:16
pnpm install
pnpm db:setup
pnpm dev
```

The data dictionary is in [`docs/data-dictionary.md`](docs/data-dictionary.md). Row-level security is documented in [`docs/rls.md`](docs/rls.md). Recovery steps are in [`docs/recovery.md`](docs/recovery.md). Deployment, launch, and handover notes are in [`docs/deployment.md`](docs/deployment.md), [`docs/user-guide.md`](docs/user-guide.md), and [`docs/admin-guide.md`](docs/admin-guide.md).

4. Open these local addresses:

| Address                                          | What you should see                                 |
| ------------------------------------------------ | --------------------------------------------------- |
| http://localhost:3000                            | Marketing home                                      |
| http://localhost:3000/templates                  | Public template gallery and live previews           |
| http://localhost:3000/how-it-works               | How SmartCMS works                                  |
| http://localhost:3000/help                       | Help centre                                         |
| http://app.localhost:3000                        | Sign-in, then the dashboard                         |
| http://app.localhost:3000/sign-up                | Create a free account                               |
| http://app.localhost:3000/admin                  | Admin console for platform administrators           |
| http://app.localhost:3000/admin/templates        | Register, version, publish, and archive templates   |
| http://app.localhost:3000/admin/reviews          | Review queue for a website’s first publication      |
| http://app.localhost:3000/admin/moderation       | Abuse reports and moderation decisions              |
| http://localhost:3000/report-abuse               | Public abuse report form                            |
| http://app.localhost:3000/admin/backups          | Last backup time and status                         |
| http://app.localhost:3000/admin/settings         | Platform settings, limits, and usage allowances     |
| http://app.localhost:3000/dashboard              | Websites the signed-in user owns or collaborates on |
| http://app.localhost:3000/dashboard/templates    | Dashboard template gallery                          |
| http://app.localhost:3000/dashboard/websites/new | Create a website from a published template          |
| http://site-a.localhost:3000                     | Published-site placeholder for `site-a`             |

Clerk handles passwords, email verification, Google sign-in, and password reset. After sign-up, SmartCMS asks the visitor to accept the policies and confirm they are 16 or over. Point a Clerk webhook at `/api/webhooks/clerk` and set `CLERK_WEBHOOK_SECRET` so user records stay in sync. Locally, the signed-in session also creates the user row on the first dashboard request.

Chrome, Edge, Firefox, and Playwright resolve `*.localhost` to this machine. If a browser does not, add the hostnames to the hosts file.

If a required environment variable is missing, the app stops with a clear error instead of starting half-configured.

### Useful commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm format
```

## Environments

| Environment    | Purpose                                                                   | Database                                                                           |
| -------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Local          | Day-to-day development on `localhost`, `app.localhost`, and `*.localhost` | Neon development branch, or a local PostgreSQL URL while services are being set up |
| Vercel Preview | One deployment per pull request                                           | A Neon branch created for that pull request                                        |
| Production     | The live platform and published websites                                  | Neon production database                                                           |

Keep secrets in Vercel environment variables. Do not commit `.env.local`.

Production hostnames come from `PLATFORM_DOMAIN` and `SITES_DOMAIN`. Example: marketing on `smartcms.example`, dashboard on `app.smartcms.example`, and user sites on `name.smartcms.site`.

Prisma uses `DATABASE_URL` (pooled) at runtime and `DIRECT_URL` (direct) for migrations.

## Free-plan limits

SmartCMS is designed to run on free plans at launch. Stay inside these allowances:

**Vercel Hobby (monthly)**

- 100 GB data transfer
- 1 million function invocations
- 4 hours active CPU
- 5,000 image transformations
- 2 cron jobs
- 50 custom domains per project

Hobby is restricted to personal, non-commercial use. Published pages must be cached, images must be processed once at upload with sharp, and backups must run on GitHub Actions.

**Neon Free**

- 1 GB storage
- 100 compute hours per month
- 6-hour restore window

**Clerk Hobby**

- 50,000 monthly retained users

**Cloudflare R2 free tier**

- 10 GB storage
- No charge for data transfer to visitors

Fair-use limits on each account keep usage inside these plans. Review current provider terms before launch.

## Project layout

```
src/app/(marketing)     Public marketing site on the platform domain
src/app/(dashboard)     Dashboard and editors on app.<platform-domain>
src/app/(admin)         Platform administration console
src/app/sites/[siteSlug] Published user websites
src/server/services     Business logic
src/server/db           Prisma client
src/lib                 Shared helpers and Zod schemas
src/proxy.ts            Hostname routing
```
