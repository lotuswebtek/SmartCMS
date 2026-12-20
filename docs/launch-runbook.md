# Launch runbook

## First-day monitoring

1. Watch Vercel function errors, Neon compute, R2 storage, and Clerk usage.
2. Open `/admin` and confirm the 70% allowance alerts.
3. Check the review queue and abuse reports at least twice on launch day.
4. Load a published subdomain and confirm the required footer links.

## Suspend a site quickly

1. Open `/admin/websites` or `/admin/moderation`.
2. Enter a reason and choose Suspend.
3. Confirm the public address shows the unavailable page.

## Roll back

1. Open the Vercel project.
2. Choose the last known-good deployment.
3. Use Instant Rollback.
4. Confirm sign-in, dashboard, and a published site.

## Free-plan allowance near the limit

1. If usage reaches 70%, pause non-essential jobs and review traffic.
2. If an allowance is about to stop the service, use the pre-approved move to Vercel Pro, then raise Neon, R2, or Clerk plans as needed.
3. Record the change in the admin allowance figures.
