# Submit the sites domain to the Public Suffix List

SmartCMS publishes each website on its own subdomain of the sites domain, for example `bakery.sites.example`. Browsers treat cookies more safely when that sites domain is on the Public Suffix List, because one customer site cannot set a cookie for another customer site.

## Why this matters

The dashboard lives on `app.<platform-domain>`. Published websites live on `<name>.<sites-domain>`. Those must stay separate. Public Suffix List registration tells browsers that `sites.example` is a public suffix, so `bakery.sites.example` and `journal.sites.example` are independent sites.

## How to submit

1. Register the sites domain and point its nameservers at Vercel.
2. Add a wildcard record for `*.<sites-domain>` on the Vercel project.
3. Confirm HTTPS works for a test subdomain.
4. Open the Public Suffix List repository at [https://github.com/publicsuffix/list](https://github.com/publicsuffix/list).
5. Follow the current submission instructions in that repository. Private domains are added under the `PRIVATE` section.
6. Include the domain owner, administrative contact, and a statement that the domain hosts independent customer websites.
7. Wait for review. After the list is updated, browsers start treating each SmartCMS subdomain as its own site.

## After approval

- Keep the dashboard on the platform domain.
- Do not set cookies on the parent sites domain.
- Recheck that published websites still load if Clerk is unavailable.
