# SmartCMS data dictionary

This dictionary describes the Prompt 2 schema. Every website-specific table carries a `siteId`, except `sites` itself, whose `id` is the site identifier.

## Platform tables

| Table               | Purpose                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `users`             | Minimal Clerk-synced profile: `clerkUserId`, `email`, `displayName`, `status`. No passwords. |
| `platform_roles`    | Platform administrator assignments.                                                          |
| `reserved_names`    | Blocked subdomains and protected names.                                                      |
| `templates`         | Reusable template master records, separate from website instances.                           |
| `template_versions` | Versioned template definitions. Updating a template does not rewrite cloned sites.           |
| `usage_limits`      | Default fair-use values and optional per-account overrides (`userId`).                       |

## Website tables

| Table               | Purpose                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `sites`             | Website records, owner, unique lower-case `subdomain`, status, and the published snapshot.     |
| `site_members`      | Collaborators and site role: `OWNER`, `EDITOR`, `DESIGNER`, `VIEWER`.                          |
| `invitations`       | Pending collaborator invitations, hashed token, and expiry.                                    |
| `domains`           | Subdomain and custom-domain mappings with verification status.                                 |
| `pages`             | Page records, slug unique per site, draft/published state, SEO fields.                         |
| `posts`             | Blog posts, slug unique per site, author name, featured image, tags, schedule, and SEO fields. |
| `post_categories`   | Blog categories, slug unique per site.                                                         |
| `page_versions`     | Revision snapshots for a page or post. The service layer keeps the last 10.                    |
| `media`             | R2 object key, MIME type, size, dimensions, alt text, and uploader.                            |
| `menus`             | Header and footer navigation JSON for a site.                                                  |
| `site_settings`     | Logo, favicon, brand colours, title, and description.                                          |
| `editor_projects`   | GrapesJS project JSON per page, plus version number.                                           |
| `site_reviews`      | First-publication review submissions, automated checks, decision, and reviewer.                |
| `abuse_reports`     | Public abuse reports and moderation decisions.                                                 |
| `blocklist_entries` | Admin-editable reserved names, protected brands, and phishing terms.                           |
| `backup_runs`       | Last database and media backup status.                                                         |
| `activity_logs`     | Actor, action, target, optional `siteId`, and metadata.                                        |

## Enums

- `SiteStatus`: `DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `REJECTED`, `SUSPENDED`, `ARCHIVED`
- `SiteRole`: `OWNER`, `EDITOR`, `DESIGNER`, `VIEWER`
- `ContentStatus`: `DRAFT`, `PUBLISHED`
- `ReviewDecision`: `PENDING`, `APPROVED`, `REJECTED`
- `ReportStatus`: `OPEN`, `DISMISSED`, `FIX_REQUESTED`, `SITE_SUSPENDED`, `ACCOUNT_SUSPENDED`

## Isolation

Application queries must filter by `siteId`. PostgreSQL row-level security is enabled as a second line of defence. See `docs/rls.md`.
