# Section 15 deliverables

| Deliverable                              | Location                                               |
| ---------------------------------------- | ------------------------------------------------------ |
| Next.js application source               | `src/app`, `src/components`                            |
| Route Handlers, Server Actions, services | `src/app/api`, `src/app/**/actions.ts`, `src/server`   |
| Schema, migrations, data dictionary      | `prisma/`, `docs/data-dictionary.md`                   |
| Templates and licence records            | `src/templates`, admin Templates                       |
| Template management and cloning          | `src/server/services/templates.ts`                     |
| Simple editor                            | dashboard Pages                                        |
| GrapesJS visual editor                   | dashboard Design Editor                                |
| Multi-tenant routing and publishing      | `src/proxy.ts`, `src/lib/host.ts`                      |
| Blog management                          | dashboard Blog                                         |
| Review, moderation, limits               | `/admin/reviews`, `/admin/moderation`, `/admin/limits` |
| Clerk configuration                      | `.env.example`, `docs/deployment.md`                   |
| Vercel, env vars, CI                     | `docs/deployment.md`, `.github/workflows`              |
| Terms, acceptable use, privacy           | marketing legal pages, marked for legal review         |
| Technical docs and help guides           | `docs/`, `/help`                                       |
| Test cases and results                   | `docs/test-report.md`                                  |
| Backup workflow and recovery             | `.github/workflows/backup.yml`, `docs/recovery.md`     |
| Usage monitoring and alerts              | `/admin`, `/admin/settings`                            |

Still open before public launch: legal approval, production Vercel deploy, and UAT sign-off.
