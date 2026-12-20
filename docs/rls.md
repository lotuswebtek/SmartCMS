# Row-level security

SmartCMS uses PostgreSQL row-level security as a second line of defence behind application checks.

## Session setting

Before a site-scoped query, the service layer sets the allowed site IDs on the current transaction:

```ts
import { setCurrentSiteIds } from "@/server/db/rls";

await setCurrentSiteIds([siteId]);
```

That helper runs:

```sql
SELECT set_config('app.current_site_ids', '<id1>,<id2>', true);
```

The third argument `true` keeps the setting local to the current transaction.

## Policies

Site-specific tables allow a row only when its site ID is in `app.current_site_ids`. The `sites` table uses `id` instead of `siteId`. `activity_logs` also allows rows whose `siteId` is null, because those records are platform-level events.

Policies are created in `prisma/migrations/20261220154732_enable_rls/migration.sql`. `FORCE ROW LEVEL SECURITY` is enabled so table owners are also subject to the policies.

## Database role

PostgreSQL superusers bypass row-level security. The application runtime role must not be a superuser and must not have `BYPASSRLS`. Local Docker Postgres currently uses the default superuser for migrations and seeding. Production on Neon should use the ordinary application role.

## Application rule

RLS does not replace authorization. Every service call still checks the signed-in user, the site ID, and the site role. Query helpers in `src/server/db/site-scope.ts` always attach `siteId` and refuse rows from another site.
