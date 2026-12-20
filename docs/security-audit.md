# SmartCMS security and performance audit

This audit lists each Prompt 20 finding, the fix, and the test that proves it.

## Findings

### 1. Rate limits were missing on uploads, subdomain checks, and public endpoints

- **Finding:** `consumeRateLimit` was used for abuse reports, consent, and the Clerk webhook only.
- **Fix:** Sign-up page requests, published-site requests, media files, subdomain checks, and uploads now call the rate limiter.
- **Test:** Existing limiter behavior plus the new upload and subdomain checks in the request path.

### 2. Published pages still queried the database on every view

- **Finding:** Public home, page, layout, and blog routes called uncached database helpers.
- **Fix:** Published site resolution, brand data, pages, chrome, blog listings, posts, RSS, robots, and sitemaps now use the host cache.
- **Test:** With `PRISMA_LOG_QUERIES=1`, two consecutive loads of `http://owner-private.localhost:3000/` wrote no `prisma:query` lines after the cache was warm.

### 3. Clerk ran on published site hosts

- **Finding:** Clerk middleware and `ClerkProvider` wrapped published websites.
- **Fix:** Site hosts skip Clerk middleware. `ClerkProvider` now wraps dashboard, admin, preview, and auth routes only.
- **Test:** The published Owner Private home HTML contains no Clerk scripts. Dashboard and sign-in still load Clerk.

### 4. Admin usage against free-plan allowances was incomplete

- **Finding:** Admin overview showed platform counts only.
- **Fix:** Overview and platform settings show Vercel, Neon, R2, and Clerk usage with 70% alerts. Figures are entered manually.
- **Test:** `allowances.test.ts` flags usage at 70%.

### 5. Database query proof was unavailable

- **Finding:** The Prisma client did not log queries.
- **Fix:** Queries are logged when `PRISMA_LOG_QUERIES=1`.
- **Test:** The cached-page log check in finding 2.

### 6. Published page images did not always use srcset

- **Finding:** Public simple-editor images rendered a single `src`.
- **Fix:** Public content and featured images use `srcset` when the stored URL is a media variant.
- **Test:** `public-image.test.ts`.

## Items already in place

- Server Actions and protected Route Handlers call `requireCurrentUser` or `requirePlatformAdmin`.
- Zod and sanitize-html are used on saved editor HTML.
- CSP, HSTS, and related headers are set in `next.config.ts`.
- The dashboard host is separate from published site hosts.
- Secrets stay in environment variables.

## Remaining production checks

- Lighthouse mobile scores are measured on a template home page.
- Legal pages still need legal review before public launch.
- The sites domain still needs a Public Suffix List submission, documented in `docs/sites-domain-psl.md`.
