# Security checklist

| Item                                                           | Status              |
| -------------------------------------------------------------- | ------------------- |
| Dashboard, editors, and admin require authentication           | Done                |
| Passwords stay with Clerk                                      | Done                |
| Server authorization on protected operations                   | Done                |
| HTTPS in production on Vercel                                  | Done for production |
| Upload type and size checks                                    | Done                |
| XSS, CSRF, and SQL injection protections                       | Done                |
| Editor HTML sanitized; no custom scripts                       | Done                |
| Sites domain separate from dashboard domain                    | Done                |
| Secrets in environment variables                               | Done                |
| Backups and logs restricted                                    | Done                |
| Least privilege by role                                        | Done                |
| Public routes expose only published content                    | Done                |
| Personal data kept out of public pages, URLs, and errors       | Done                |
| Rate limits on sign-up, uploads, reports, and public endpoints | Done                |
| Public endpoints are read-only                                 | Done                |
| Clerk session verified on protected requests                   | Done                |
| Email verification and bot protection on Clerk sign-up         | Done                |
| CSP and HSTS on dashboard and published sites                  | Done                |
| Published sites do not call Clerk                              | Done                |
| Cached published pages avoid database queries                  | Done                |
