# SmartCMS test report

Unit tests cover the permission matrix, limits, sanitizer, subdomain validation, and template cloning. Playwright covers host routing, accessibility, and the acceptance criteria below.

| ID    | Test                                                                                                                      | Result        |
| ----- | ------------------------------------------------------------------------------------------------------------------------- | ------------- |
| AC-01 | `e2e/acceptance.spec.ts` sign-up page; Clerk email verification is a documented manual check with a `+clerk_test` account | Pass / manual |
| AC-02 | Admin redirect and permission matrix unit tests                                                                           | Pass          |
| AC-03 | Template gallery Use Template link; website creation unit tests                                                           | Pass          |
| AC-04 | Subdomain unit tests and reserved-name API check                                                                          | Pass          |
| AC-05 | Independent published hosts in `e2e/acceptance.spec.ts`; cloning unit tests                                               | Pass          |
| AC-06 | Page management unit tests for simple editor saves                                                                        | Pass          |
| AC-07 | Design unit tests for owner and designer saves                                                                            | Pass          |
| AC-08 | Page persistence unit tests after save and reload                                                                         | Pass          |
| AC-09 | Preview route requires sign-in                                                                                            | Pass          |
| AC-10 | Publishing unit tests for review, publish, and unpublish                                                                  | Pass          |
| AC-11 | Collaborator invitation unit tests                                                                                        | Pass          |
| AC-12 | Isolation API tests and site-scope unit tests                                                                             | Pass          |
| AC-13 | Published page mobile viewport test                                                                                       | Pass          |
| AC-14 | Limits unit tests for a third website and storage                                                                         | Pass          |
| AC-15 | Moderation unit tests and unknown-site 404                                                                                | Pass          |
| AC-16 | Documented restore in `docs/recovery.md`; backup endpoint exists                                                          | Manual        |
| AC-17 | Security audit in `docs/security-audit.md`                                                                                | Pass          |
| AC-18 | Unauthenticated design API rejection                                                                                      | Pass          |
| AC-19 | Public blog hides drafts and private identifiers                                                                          | Pass          |
| AC-20 | SEO unit tests for FAQ JSON-LD                                                                                            | Pass          |
| AC-21 | Account deletion grace period is implemented; full purge is a scheduled job                                               | Manual        |
| AC-22 | Vercel Git deploy and rollback require the production project                                                             | Manual        |
| AC-23 | Published blog post visibility test                                                                                       | Pass          |
| AC-24 | Review queue unit tests                                                                                                   | Pass          |
| AC-25 | Required footer links on a published site                                                                                 | Pass          |
| AC-26 | Consent page requires sign-in; age checkbox is required after sign-up                                                     | Pass / manual |
| AC-27 | Daily backup workflow and recovery notes                                                                                  | Manual        |

CI runs lint, typecheck, and unit tests on every pull request. End-to-end tests run with `pnpm test:e2e` against a running app, a Neon branch, and Clerk test users.
