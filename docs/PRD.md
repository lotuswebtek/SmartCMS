# SmartCMS Product Requirements Document

Markdown copy of SmartCMS PRD 2.1, converted from the source Word document for use during implementation.

SMARTCMS
Product Requirements Document
Functional, Technical & Acceptance Requirements

Document type
Product Requirements Document (PRD)

Version
2.1 – Free public platform on Next.js, Node.js, PostgreSQL, Tailwind CSS, Clerk and Vercel (decisions from v2.0 review included)

Related document
SmartCMS Business Requirements Document (BRD) v2.1

Project duration
Estimated 12–14 weeks (to be confirmed)

Target users
Members of the public worldwide, aged 16 or over, with a free account

Price to users
Free (zero cost); free websites show a small “Built with SmartCMS” link

Initial templates
3–4 templates, including the approved reference template

Development approach
Custom-built using open-source technologies

Hosting model
Vercel Hobby (free) – one multi-tenant deployment serving the dashboard and every published website

1. Product Overview
   SmartCMS is a free, WordPress-style website builder and content management system. Anyone can sign up, choose a website template, customise it, write blog posts and, after a one-time review by the SmartCMS team, publish it on a free SmartCMS subdomain. One multi-tenant application on Vercel serves the SmartCMS dashboard and every published website.
   The platform includes a template library, beginning with the approved reference template, and two editing experiences: a simple content editor for routine changes and an advanced visual editor for layout and design changes.
   1.1 Product Vision
   Give anyone – individuals, small businesses and community groups – a professional website at zero cost, created from templates and managed without coding.
   1.2 Product Goals
   Let anyone sign up and create websites for free.
   Create websites from reusable templates.
   Let users run a basic blog on their website.
   Run many independent websites on one platform while keeping their data separate.
   Support both simple content editing and advanced visual editing.
   Provide secure preview and publishing to a free subdomain.
   Keep the platform safe with review of new websites, fair-use limits, abuse reporting and moderation.
   Run on the free plans of Vercel, Neon, Clerk and Cloudflare R2 at launch.
   Build on Next.js, Node.js, PostgreSQL, Tailwind CSS and Clerk, deployed on Vercel.
   1.3 How SmartCMS Compares with WordPress
   Aspect
   WordPress
   SmartCMS

Cost to the user
Software is free, but self-hosting needs paid hosting and a domain; WordPress.com has a free plan and paid plans from about $4 per month
Free: hosting, subdomain and HTTPS are included; no paid plans

Free-plan branding
WordPress.com free sites show adverts and WordPress.com branding
No adverts; a small “Built with SmartCMS” link

Free storage
About 1 GB on the WordPress.com free plan
100 MB per account at launch (see section 5)

Technology
PHP with MySQL or MariaDB
Next.js, Node.js, PostgreSQL and Tailwind CSS

Hosting
Self-hosted or on WordPress.com
Hosted for every user on Vercel

Updates and security
The site owner updates core, themes and plugins
Managed centrally by the SmartCMS team

Designs
Thousands of themes
A curated SmartCMS template library

Extensions
Plugins
Not in the MVP; considered for later releases

Moderation
WordPress.com sites go live immediately; its team reviews sites after they are reported
New websites are reviewed before their first publication, and reported afterwards like WordPress.com

Minimum age
WordPress.com: 13, or 16 in Europe
16 everywhere

2. Users and Roles
   SmartCMS has platform-level roles for the team that runs SmartCMS and site-level roles that apply to one website only. The same person can hold different site roles on different websites.
   Role
   Level
   Primary permissions

Platform Administrator
Platform
Manage templates, platform settings and fair-use limits; review new websites before their first publication; handle abuse reports; suspend or remove websites and accounts. May open a user’s website only for support or moderation, and every such access is logged.

Site Owner
Site
Creates the website. Full control: edit, design, publish, settings, invite and remove collaborators, transfer or delete the website.

Editor
Site
Edit pages, blog posts and media; save drafts; publish if the owner allows it.

Designer
Site
Use the visual editor; modify layouts, sections, colors and typography.

Viewer
Site
View drafts and previews; cannot edit or publish.

Visitor
Public
View published pages only; report abuse. No account needed.

Permissions must be enforced by the backend on every protected action. Hiding a button in the user interface is not sufficient authorisation. 3. Technology Stack
Layer
Technology
Purpose

Frontend
Next.js (App Router), React, TypeScript
Marketing site, user dashboard, editors and rendering of every published website.

Backend
Node.js, TypeScript – Next.js Route Handlers and Server Actions on Vercel Functions (Node.js runtime)
APIs, authorization, business logic, publishing and webhooks.

Authentication
Clerk
Public sign-up, sign-in, email verification, social login, sessions and password reset. The backend verifies the Clerk session on every protected request; SmartCMS stores site roles itself.

Database
PostgreSQL (Neon serverless Postgres via the Vercel Marketplace)
Users, websites, templates, pages, media records and settings.

Data access
Prisma
Typed, parameterised queries and migrations.

Styling
Tailwind CSS
Dashboard UI and template components.

Visual editor
GrapesJS
Drag-and-drop page and layout editing in the browser.

Media storage
Cloudflare R2 (S3-compatible), free tier
Uploaded images and backup files. 10 GB free with no charge for data transfer to visitors; chosen over Vercel Blob, whose free allowance is 1 GB.

Image processing
sharp (Node.js library)
Resizes and compresses images once at upload, so the site does not depend on Vercel’s image optimization allowance (5,000 transformations per month on Hobby).

Deployment and hosting
Vercel (Hobby plan)
Builds, preview deployments, production hosting, CDN, wildcard subdomains, custom domains and automatic HTTPS.

Security
Zod, sanitize-html, Next.js security headers, Vercel Firewall rate-limit rules, Clerk bot protection
Input validation, HTML sanitization, security headers, request limits and protection against bot sign-ups.

Scheduled jobs
GitHub Actions scheduled workflows (and Vercel Cron Jobs, limited to 2 on Hobby)
Daily backup exports, clean-up of inactive drafts and usage checks.

Version control and CI
Git / GitHub with Vercel’s Git integration
Review workflow; every pull request gets its own preview deployment.

4. Product Architecture Requirements
   One Next.js application on Vercel serves three areas: the public marketing site, the dashboard and editors (on an app subdomain), and published user websites.
   Published websites are served from a separate domain from the dashboard (for example name.<sites-domain>), and that domain is registered on the Public Suffix List so websites cannot read each other’s or the dashboard’s cookies.
   Next.js middleware reads the hostname of each request and routes it to the correct website using a controlled domain mapping stored in the database and cached.
   A wildcard domain on Vercel provides user subdomains; this requires the domain to use Vercel’s nameservers. Custom domains (P1) are added through Vercel’s domain API and verified before use.
   Backend logic lives in a TypeScript service layer used by Route Handlers and Server Actions. Every service call receives the signed-in user and the site identifier and checks access.
   Template master records are kept separate from website instances.
   A website’s first publication passes through a review queue; its status stays “pending review” until a platform administrator approves it.
   Every website-specific record carries a site identifier. PostgreSQL row-level security is used as a second line of defence where practical.
   Published pages are generated and cached on Vercel’s CDN. Publishing triggers on-demand revalidation, so public traffic rarely reaches the database.
   GrapesJS project data is stored in a structured, versioned format.
   Media is stored in Cloudflare R2 under site-specific paths. Uploads are authorised by the server, resized and compressed once, and counted against per-account limits.
   Clerk webhooks (user created, updated, deleted) keep a minimal user record in PostgreSQL in step with Clerk.
   Functions are short-lived, so long tasks such as cloning a large template or exporting a website are split into small steps or run as background jobs.
   Separate local development, preview (one per pull request, with its own Neon database branch) and production environments are maintained. Secrets are kept in Vercel environment variables.
5. Functional Requirements
   Priority definitions: P0 = required for MVP; P1 = important for the initial release or early update; P2 = future enhancement.
   Account and authentication
   ID
   Requirement
   Priority

FR-001
Anyone can sign up for a free account with email and password or a social login (for example Google) through Clerk.
P0

FR-002
New accounts must verify their email address before submitting a website for publishing.
P0

FR-003
Users accept the terms of service, acceptable use policy and privacy policy at sign-up.
P0

FR-004
Users confirm at sign-up that they are 16 or over, or older where local law requires it.
P0

FR-005
Users can sign in and sign out securely.
P0

FR-006
Users can reset forgotten passwords through Clerk’s secure reset process.
P0

FR-007
Sign-up is protected against bots and abuse with Clerk bot protection and rate limits.
P0

FR-008
The backend enforces access permissions for every protected operation.
P0

FR-009
Platform administrators can suspend or deactivate accounts.
P0

FR-010
Users can manage their profile and delete their account. Deletion removes their websites and personal data after a grace period.
P1

FR-011
The system records important user and security activity.
P1

Collaborators
ID
Requirement
Priority

FR-012
Site owners can invite collaborators to a website by email.
P0

FR-013
Site owners can assign and change each collaborator’s role: Editor, Designer or Viewer.
P0

FR-014
Site owners can remove collaborators; access ends immediately.
P0

FR-015
Invitations expire after a set time and can be revoked.
P1

FR-016
Site owners can transfer ownership to another collaborator.
P1

Dashboard
ID
Requirement
Priority

FR-017
The dashboard lists the websites the user owns or collaborates on.
P0

FR-018
The dashboard provides a Create Website action, within the user’s account limits.
P0

FR-019
The dashboard displays each website’s status: draft, pending review, published, rejected, suspended or archived.
P0

FR-020
The dashboard displays website names and addresses.
P0

FR-021
The dashboard shows usage against fair-use limits (websites and storage).
P1

FR-022
Users can search or filter the website list.
P1

FR-023
The dashboard displays recently updated websites.
P1

FR-024
First-time users see a short onboarding guide.
P1

Website management
ID
Requirement
Priority

FR-025
Users can create a website, within their fair-use limit.
P0

FR-026
Users can enter a website name and basic settings.
P0

FR-027
Users choose a free subdomain; the system checks availability and blocks reserved and offensive names.
P0

FR-028
Users can select a template during creation.
P0

FR-029
The system generates a unique website identifier.
P0

FR-030
The system creates an independent website instance owned by the user.
P0

FR-031
Site owners can update website settings.
P0

FR-032
Users can view details for an individual website.
P0

FR-033
Site owners can delete a website with confirmation and a recovery period.
P0

FR-034
Site owners can archive (unpublish and hide) a website.
P1

FR-035
Draft websites that were never published and not edited for 6 months are deleted after two email warnings.
P1

Template management
ID
Requirement
Priority

FR-036
The system provides a central template library.
P0

FR-037
Each template displays a name, preview image and short description.
P0

FR-038
Users can preview a template as a live demo before selecting it.
P0

FR-039
Users can select a template.
P0

FR-040
The system clones the selected template into a new website instance.
P0

FR-041
Cloned websites keep independent content and settings.
P0

FR-042
Platform administrators can add or register templates.
P0

FR-043
Updating a template does not automatically overwrite existing websites.
P0

FR-044
Every template is built with Tailwind CSS, is responsive and passes accessibility checks before release.
P0

FR-045
Templates can be categorised, for example business, portfolio or blog.
P1

FR-046
Platform administrators can create template versions.
P1

FR-047
Platform administrators can archive templates.
P1

Reference template
ID
Requirement
Priority

FR-048
The approved reference template is available as the first SmartCMS template.
P0

FR-049
The template includes the approved page structure and design assets, with rights to redistribute them to users.
P0

FR-050
The template includes reusable header and footer components.
P0

FR-051
The template includes configurable navigation.
P0

FR-052
Text, images and relevant content fields can be edited.
P0

FR-053
The template supports responsive layouts.
P0

FR-054
The template can be reused to create any number of websites.
P0

FR-055
Changes to cloned websites do not modify the original template.
P0

Page management
ID
Requirement
Priority

FR-056
Users can create pages within a website they own or can edit.
P0

FR-057
Users can edit existing pages.
P0

FR-058
Users can delete pages with confirmation.
P0

FR-059
Users can set page titles.
P0

FR-060
Users can configure page URL slugs.
P0

FR-061
Users can save pages as drafts.
P0

FR-062
Permitted users can publish pages.
P0

FR-063
Permitted users can unpublish pages.
P0

FR-064
Users can preview pages before publishing.
P0

FR-065
The system keeps basic page revision history.
P1

Blog management
ID
Requirement
Priority

FR-066
Users can create, edit and delete blog posts on a website they own or can edit.
P0

FR-067
Blog posts are written in the simple editor, with headings, formatting, links and images.
P0

FR-068
Users can save posts as drafts, preview them and publish or unpublish them.
P0

FR-069
Each post has a title, URL slug, author display name, publish date and optional featured image.
P0

FR-070
Users can create categories and assign posts to them.
P0

FR-071
Every template includes a blog listing page, category pages and a post page.
P0

FR-072
Users can edit SEO title and meta description for each post.
P1

FR-073
Users can schedule a post to publish at a later date and time.
P1

FR-074
Users can add tags to posts.
P1

FR-075
Each website’s blog provides an RSS feed.
P1

FR-076
Blog comments are not offered in the MVP.
P0

Simple content editor
ID
Requirement
Priority

FR-077
Users can edit text fields and headings.
P0

FR-078
Users can update paragraphs and formatted text within approved fields.
P0

FR-079
The simple editor provides basic formatting: headings, bold, italic, lists, links, and undo and redo.
P0

FR-080
Users can replace images.
P0

FR-081
Users can edit button labels and destinations.
P0

FR-082
Users can update contact information.
P0

FR-083
Users can save changes without publishing immediately.
P0

FR-084
Users can preview content changes before publishing.
P0

FR-085
The simple editor shows only approved content fields. It does not expose layout tools, code, database access or system settings.
P0

FR-086
Simple editor users cannot view, search or export other users’ accounts, other websites’ data or raw database records.
P0

FR-087
SEO and AEO features work only with public, approved content. They have no access to user accounts, user data, drafts, logs or database records.
P0

FR-088
Public pages, sitemaps, structured data and public API responses contain no user data, email addresses, internal IDs or other private information.
P0

FR-089
The platform has no search, chatbot or AI feature that can query user data or internal records.
P0

FR-090
Dashboard, API, draft and preview routes require authentication and are excluded from indexing (noindex and robots rules).
P0

FR-091
Users can edit basic SEO metadata.
P1

FR-092
Users must enter alternative text when adding or replacing an image.
P1

FR-093
Users can add FAQ blocks. Each answer is written by the user and limited to public page content, to support Answer Engine Optimisation (AEO).
P1

FR-094
The system generates basic schema.org structured data (JSON-LD), such as Organization, FAQPage and Article, from approved public content fields only.
P1

FR-095
The editor displays a basic SEO and AEO checklist: one clear H1, question-style headings, a short direct answer near the top, alt text and a meta description.
P1

Visual editor
ID
Requirement
Priority

FR-096
Site owners and designers can open the visual editor for a page.
P0

FR-097
Users can add page sections and components.
P0

FR-098
Users can drag and drop supported components.
P0

FR-099
Users can edit text visually.
P0

FR-100
Users can add images, links and buttons.
P0

FR-101
Users can modify supported colours and backgrounds.
P0

FR-102
Users can modify supported spacing and layout settings.
P0

FR-103
Users can preview desktop, tablet and mobile breakpoints.
P0

FR-104
The editor saves and reloads structured project data.
P0

FR-105
Only permitted roles can save design changes.
P0

FR-106
Custom code (raw HTML or JavaScript) blocks are disabled on user websites in the MVP.
P0

FR-107
The editor supports undo and redo where available.
P1

Media library
ID
Requirement
Priority

FR-108
Users can upload images to a website they can edit.
P0

FR-109
Users can browse media associated with their website.
P0

FR-110
Users can replace media where permitted.
P0

FR-111
Media records are associated with the correct website.
P0

FR-112
The system validates upload type, size and security. Only JPG, PNG, WebP and GIF images are accepted; SVG is refused.
P0

FR-113
Images are resized to a maximum of 2,000 pixels and compressed once at upload, with smaller sizes generated for mobile.
P0

FR-114
Uploads are refused with a clear message when an account reaches its storage limit.
P0

FR-115
Users can embed videos from services such as YouTube or Vimeo; video files cannot be uploaded.
P0

FR-116
Users can upload PDF documents (version 1.1).
P1

FR-117
Users can delete media after checking where it is used.
P1

Menus and navigation
ID
Requirement
Priority

FR-118
Users can create and edit website menus.
P1

FR-119
Users can add pages and approved links to menus.
P1

FR-120
Users can reorder menu items.
P1

FR-121
Users can edit menu labels and destinations.
P1

Publishing and domains
ID
Requirement
Priority

FR-122
Users can preview unpublished websites using a protected preview route.
P0

FR-123
Permitted users can publish websites. A website’s first publication is submitted for review instead of going live.
P0

FR-124
Platform administrators see new websites in a review queue and can approve them or reject them with a reason.
P0

FR-125
Before review, automated checks run on the website: reserved and blocked names, blocked words and links to known harmful sites.
P0

FR-126
The owner is notified by email when a website is approved or rejected, and can fix and resubmit a rejected website.
P0

FR-127
Review decisions are made within 24 hours (target).
P0

FR-128
After approval, later updates publish immediately, still subject to automated checks and abuse reports.
P0

FR-129
Permitted users can unpublish websites.
P0

FR-130
Every published website gets a free subdomain on the SmartCMS sites domain.
P0

FR-131
Every published website uses HTTPS automatically.
P0

FR-132
Incoming domain requests resolve to the correct website.
P0

FR-133
A website cannot serve another website’s private content.
P0

FR-134
Publishing updates the live website within an agreed time (proposed: under one minute) using on-demand revalidation.
P0

FR-135
Suspended websites show a neutral “website unavailable” page, and websites awaiting review show a “coming soon” page.
P0

FR-136
Every free website shows a small “Built with SmartCMS” link in the footer, which owners cannot remove in the MVP.
P0

FR-137
Site owners can change their subdomain if the new name is available.
P1

FR-138
Site owners can connect a custom domain they own (version 1.1): the system shows the DNS records, verifies the domain and adds it through Vercel’s domain API.
P1

SEO and settings
ID
Requirement
Priority

FR-139
Users can configure website logos.
P0

FR-140
Users can configure supported brand colours.
P0

FR-141
Users can manage basic website settings.
P0

FR-142
Users can edit SEO page titles.
P1

FR-143
Users can edit meta descriptions.
P1

FR-144
Users can configure favicons.
P1

Abuse prevention and moderation
ID
Requirement
Priority

FR-145
Every published website links to a “Report abuse” form, next to the “Built with SmartCMS” link.
P0

FR-146
Platform administrators can review reports in a moderation queue.
P0

FR-147
Platform administrators can suspend and restore websites and accounts; the reason is recorded and the owner is notified.
P0

FR-148
The system enforces the fair-use limits below, and platform administrators can change them in platform settings.
P0

FR-149
Forms that collect passwords or payment card details cannot be added to user websites.
P0

FR-150
Administrator actions on user websites are logged.
P0

FR-151
New website names and content are screened against blocklists of reserved names, protected brands and common phishing terms.
P1

Fair-use limits (starting values)
These values are set to fit the free plans of Vercel, Neon and Cloudflare R2, and can be raised once funding is in place.
Limit
Starting value

Websites per account
2

Pages per website
30

Blog posts per website
100

Media storage per account
100 MB

Largest image upload
5 MB

Collaborators per website
3

Saved revisions per page or post
Last 10

Inactive draft websites
Deleted after 6 months without edits, following two email warnings

Privacy and user data
ID
Requirement
Priority

FR-152
The platform shows a privacy policy and cookie notice; published websites set no tracking cookies by default.
P0

FR-153
SmartCMS stores only the user data it needs (Clerk user ID, email address and display name).
P0

FR-154
Users can export their website content (pages, settings and media list) as a download.
P1

Backup and audit
ID
Requirement
Priority

FR-155
The database is exported every day by a scheduled job to a separate Cloudflare R2 backup bucket, in addition to Neon’s 6-hour instant restore window.
P0

FR-156
Backups are kept as 7 daily, 4 weekly and 3 monthly copies.
P0

FR-157
Deleted media can be recovered for 30 days, and the media bucket is copied to the backup bucket every week.
P0

FR-158
Configuration lives in Git, and the list of environment variables is stored securely outside Vercel.
P0

FR-159
Platform administrators can initiate or verify backups.
P1

FR-160
The system records important administrative, moderation and publishing activity.
P1

FR-161
A documented process exists to restore website data from backups.
P1

6. User Workflows
   6.1 Sign up and create a first website
   A visitor opens SmartCMS and selects Get started – it’s free.
   The visitor signs up through Clerk with email or Google and verifies their email address.
   The new user accepts the terms of service and privacy policy.
   The user browses and previews available templates.
   The user selects a template, enters a website name and picks a free subdomain.
   The system checks the account limits and the subdomain, creates the website and copies the template’s approved structure and configuration.
   The user is taken to the new website workspace, with onboarding tips.
   Expected result: A new, independent draft website, owned by the user, is ready for editing.
   6.2 Edit content using the simple editor
   The owner or an editor opens the website and selects Pages.
   The user selects a page and opens the Simple Editor.
   The user updates permitted text, images, buttons or contact fields.
   The user saves a draft and previews the result.
   A permitted user publishes the change.
   Expected result: Content changes are saved without requiring layout editing.
   6.3 Edit a page using the visual editor
   The owner or a designer opens the website and page.
   The user launches the Visual Editor.
   The system loads the saved editor project.
   The user adds or modifies supported components and styling.
   The user saves, previews and publishes according to their permissions.
   Expected result: The page layout is updated and the saved project can be reloaded.
   6.4 Write a blog post
   The owner or an editor opens the website and selects Blog.
   The user selects New Post, writes the post in the simple editor and adds a featured image and category.
   The user saves a draft and previews the post.
   A permitted user publishes the post; it appears on the blog page of a published website.
   Expected result: The post is live on the website’s blog and listed under its category.
   6.5 Invite a collaborator
   The site owner opens Website Settings and selects Team.
   The owner enters the collaborator’s email address and chooses a role.
   The system sends an invitation.
   The invitee signs in, or signs up for free through Clerk, and accepts.
   The website appears in the collaborator’s dashboard with the permissions of their role.
   Expected result: The collaborator can reach only this website, and only within their role.
   6.6 Publish a website
   The user checks the website’s content and preview.
   The user confirms the free subdomain.
   The system checks that the email address is verified, the website is not suspended and limits are respected.
   A permitted user selects Publish.
   First publication: the website is submitted for review, runs through automated checks, and its address shows a “coming soon” page (see 6.7).
   Later publications: the system saves the published version and revalidates the cached pages, and the update goes live over HTTPS.
   Expected result: An approved website’s address displays the correct published website.
   6.7 Review a new website (platform administrator)
   The administrator opens the Review Queue, oldest submissions first, with the results of the automated checks.
   The administrator opens the website preview and checks it against the acceptable use policy.
   The administrator approves the website, or rejects it with a reason.
   Approved: the website goes live on its subdomain. Rejected: the owner is told why and can fix and resubmit.
   The decision and the administrator’s name are recorded.
   Expected result: Every new website is checked by a person before it is public, within 24 hours.
   6.8 Report and moderate an abusive website
   A visitor selects Report abuse on a website and describes the problem.
   The report enters the moderation queue.
   A platform administrator reviews the website.
   The administrator dismisses the report, asks the owner to fix the content, or suspends the website or account, recording the reason.
   The owner is notified of the decision.
   Expected result: Abusive content is removed quickly and the decision is recorded.
   6.9 Add a new template (platform administrator)
   The administrator builds the template with Tailwind CSS components and GrapesJS blocks.
   The administrator confirms the template’s design and content can be redistributed.
   The template is checked for responsive layout and accessibility.
   The administrator previews it and publishes it to the template library.
   Expected result: The template is available to all users; existing websites are not changed.
7. User Interface Requirements
   7.1 Public Marketing Site
   Home
   Template gallery
   How it works
   Help centre
   Sign up / Sign in
   Terms of service, acceptable use policy and privacy policy
   7.2 User Dashboard Navigation
   My Websites
   Templates
   Account Settings
   Help
   7.3 Website Workspace Navigation
   Overview
   Pages
   Blog
   Menus
   Media
   Design Editor
   Domain (subdomain; custom domain from version 1.1)
   SEO
   Team
   Website Settings
   7.4 Platform Administration Console
   Overview and usage against free-plan allowances
   Review Queue
   Templates
   Users
   Websites
   Abuse Reports
   Activity Logs
   Platform Settings and Limits
   7.5 Dashboard Content
   The user’s websites and their status, including pending review.
   Usage against fair-use limits.
   Recently updated websites.
   Suggested templates.
   Create Website action.
   7.6 Template Card
   Template thumbnail and name.
   Category and short description.
   Preview action.
   Use Template action.
   7.7 Editor Interface
   Page selector and editing workspace.
   Component library for visual editing.
   Content and style settings.
   Save, preview and publish controls.
   Clear indication of draft and published state.
8. Non-Functional Requirements
   8.1 Performance
   Published pages are served from Vercel’s CDN. Target Largest Contentful Paint under 2.5 seconds on mobile for template pages (proposed).
   Target dashboard load time: approximately three seconds under normal conditions.
   Target routine save response: approximately two seconds under normal conditions.
   Images are optimised and sized appropriately for each device.
   Database connections use Neon’s serverless driver or connection pooling to suit short-lived functions.
   Performance targets must be verified on Vercel production with representative content.
   8.2 Security
   Require authentication for the dashboard, editors and administration console.
   Leave password storage and hashing to Clerk; SmartCMS never stores passwords.
   Enforce authorisation on the server for every protected operation.
   Use HTTPS for all traffic; Vercel issues certificates automatically.
   Validate uploads and restrict permitted file types and sizes.
   Protect against common web vulnerabilities including XSS, CSRF and SQL injection.
   Sanitise all HTML saved by the editors; no custom scripts on user websites in the MVP.
   Serve user websites from a separate domain from the dashboard, registered on the Public Suffix List.
   Keep database credentials and secrets in Vercel environment variables, never in frontend code or source control.
   Protect backups and restrict access to logs and operational data.
   Apply least privilege: each role, API and editor feature gets only the data access it needs.
   Expose only published, public content through SEO, AEO and public delivery routes; never expose user or internal data.
   Keep personal data out of page source, metadata, structured data, URLs, logs and error messages.
   Rate-limit sign-up, uploads and public endpoints, and keep public endpoints read-only.
   Verify the Clerk session token on the server for every protected request.
   Require email verification and bot protection on public sign-up.
   Send security headers (including Content-Security-Policy and HSTS) on the dashboard and published websites.
   8.3 Reliability and Recovery
   Export the database every day at a quiet hour (proposed 02:00 UTC) with a scheduled GitHub Actions workflow, and store the export in a separate Cloudflare R2 backup bucket, outside the database provider.
   Keep 7 daily, 4 weekly and 3 monthly database copies.
   Use Neon’s 6-hour instant restore window to undo recent mistakes quickly.
   Keep deleted media recoverable for 30 days and copy the media bucket to the backup bucket every week.
   Recovery point objective: at most 24 hours of data lost (at most 6 hours for mistakes noticed quickly). Recovery time objective: platform restored within 4 hours.
   Test a full restore before launch and then every month.
   Use Vercel’s instant rollback to return to the previous deployment after a faulty release.
   Document recovery procedures and test restoration before launch.
   Log publishing and application errors, with monitoring and alerts.
   Published websites stay viewable if Clerk is unavailable, because public pages do not need sign-in.
   8.4 Usability and Accessibility
   Make website creation and routine editing usable without coding knowledge.
   Provide onboarding and help guides for first-time users.
   Use consistent navigation and clear action labels.
   Provide confirmation for destructive actions.
   Support common desktop, tablet and mobile screen sizes.
   Templates and the dashboard aim for WCAG 2.1 AA: accessible labels, keyboard navigation and sufficient contrast.
   8.5 Scalability
   Support many independent websites on one multi-tenant deployment.
   Rely on Vercel’s automatic scaling for functions, and on CDN caching to keep public traffic off the database.
   Enforce fair-use limits per account.
   Monitor usage against every free-plan allowance (Vercel, Neon, Cloudflare R2, Clerk), with alerts at 70%.
   Rough capacity on the free plans is a few hundred active websites; the upgrade path is documented in BRD section 8.
   Avoid hard-coded assumptions that prevent custom domains, more templates or future add-ons.
   8.6 Abuse Prevention, Privacy and Legal
   Publish terms of service, an acceptable use policy and a privacy policy, reviewed by legal, before public launch.
   SmartCMS launches worldwide. Comply with the strictest common data-protection rules, such as the EU and UK GDPR, including consent, access, export and deletion rights, and check other launch-market laws with legal.
   Run a documented takedown process for abuse and copyright complaints, with an agreed response time.
   The minimum sign-up age is 16 everywhere, or older where local law requires it. This matches the highest age WordPress.com and Wix use in Europe and avoids per-country rules.
   Collect the minimum personal data. Clerk holds identity data; SmartCMS stores only the Clerk user ID, email address and display name.
   Add no analytics or tracking cookies to published websites by default.
9. Data Requirements
   Entity / table
   Purpose

users
Minimal profile synced from Clerk: Clerk user ID, email, display name and status. No passwords.

platform_roles
Platform administrator assignments.

sites
Website records, owner and status (draft, pending review, published, rejected, suspended, archived).

site_members
Collaborators and their site role (Owner, Editor, Designer, Viewer).

invitations
Pending collaborator invitations and their expiry.

domains
Subdomain and custom-domain mappings and verification status.

reserved_names
Blocked subdomains, protected brands and other reserved names.

templates
Reusable template master records.

template_versions
Version history for template definitions.

pages
Website page records and publication state.

page_versions
Page revision history.

posts
Blog posts, their status and publish date.

post_categories
Blog categories and the posts assigned to them.

media
Uploaded file metadata, size and Cloudflare R2 references.

menus
Website navigation structures.

site_settings
Website-specific configuration.

editor_projects
Structured visual editor project data.

usage_limits
Per-account and per-site limits and current usage.

site_reviews
Review submissions, automated check results, decisions, reasons and reviewer.

abuse_reports
Reports, their status and moderation decisions.

activity_logs
Important user, administrator and system actions.

9.1 Data Isolation Rules
Every website-specific record must be associated with a site identifier.
All read, update and delete operations must verify that the user is the owner or a collaborator with the required role.
Platform administrators may open a website only for support or moderation, and every such access is logged.
Template master data must remain separate from each website instance.
Template changes must not silently overwrite existing websites.
Media delivery and preview routes must respect website permissions.
PostgreSQL row-level security is applied as a second layer where practical. 10. Acceptance Criteria
ID
Acceptance criterion

AC-01
A member of the public can sign up for free, verify their email and reach the dashboard. No payment details are requested anywhere.

AC-02
A user without the required role cannot perform restricted actions, and a non-administrator cannot reach the administration console.

AC-03
A user can create a website from a template and choose a free subdomain.

AC-04
Reserved or already-taken subdomains are rejected.

AC-05
The system creates a new website with independent content and settings.

AC-06
An editor can change text and images without changing the page layout.

AC-07
A site owner or designer can add or modify supported visual components.

AC-08
Saved changes persist after the user signs out and signs in again.

AC-09
Users can preview changes before publication.

AC-10
A site owner can publish and unpublish a website. A new website’s first publication enters the review queue; once approved it appears on its subdomain over HTTPS, and later updates go live within the agreed time.

AC-11
An invited collaborator sees only that website, within their role, and loses access immediately when removed.

AC-12
User A cannot read or change User B’s website through the interface or the API, and changes to one website do not alter another.

AC-13
Published pages render acceptably on desktop and mobile.

AC-14
Fair-use limits are enforced: for example a third website or an upload beyond 100 MB of storage is refused with a clear message.

AC-15
An abuse report reaches the moderation queue, an administrator can suspend the website, and the suspended website shows the unavailable page.

AC-16
A backup can be restored using the documented recovery process.

AC-17
Security testing finds no unresolved critical or high-severity issues at launch.

AC-18
A simple editor user cannot access other users’ data, other websites’ data or database records through the editor or its APIs.

AC-19
Public pages, sitemaps, structured data and public API responses contain no user data or private information, and unauthenticated requests cannot reach drafts, previews or dashboard data.

AC-20
A page edited in the simple editor can publish FAQ content with valid structured data (JSON-LD).

AC-21
Deleting an account removes the user’s websites and personal data after the grace period.

AC-22
The platform deploys to Vercel from Git, each pull request gets a preview deployment, and rollback to a previous deployment is tested.

AC-23
A user can write, categorise, preview and publish a blog post, and it appears on the website’s blog page.

AC-24
An administrator can approve or reject a website in the review queue; the owner is notified, and a rejected website can be resubmitted.

AC-25
Every free website shows the “Built with SmartCMS” and “Report abuse” links, and owners cannot remove them.

AC-26
Sign-up requires confirming the minimum age of 16.

AC-27
The daily backup runs automatically, and a full restore from it meets the 4-hour recovery time objective.

11. MVP Prioritisation
    Priority
    Features

Must have – P0
Free public sign-up through Clerk (age 16+); site roles and collaborators; dashboard; website creation; free subdomains; 3–4 templates including the reference template; cloning; page management; basic blog; simple editor; visual editor; media; preview; review before first publication; publishing; “Built with SmartCMS” link; data isolation; fair-use limits; abuse reporting and moderation; terms and privacy policy; daily backups.

Should have – P1
Custom domains (version 1.1); PDF uploads; post scheduling, tags and RSS; activity logs; basic SEO; page revision history; menu management; template versioning; content export; onboarding guide.

Could have – P2
Optional paid add-ons (only if approved); e-commerce; plugin or template marketplace; AI generation; advanced analytics; self-hosted edition.

12. Development and Testing Approach
    Review and confirm requirements for each module.
    Approve relevant UI/UX designs and user flows.
    Implement the module and its API and database changes.
    Run developer tests and code review on each pull request, using its Vercel preview deployment.
    Perform integration and regression testing.
    Perform role, website-isolation and abuse-control security tests.
    Conduct user acceptance testing with members of the public, including non-technical users.
    Deploy to production only after the release criteria are met.
    Maintain source code in Git. Use separate development, preview and production environments, each with its own database and Clerk instance. Production changes must follow an approved deployment process; Vercel’s instant rollback is available if a release fails.
13. Release Plan
    Release
    Scope

MVP / Version 1.0
Free public sign-up, website management, 3–4 templates, both editors, basic blog, media, preview, review before first publication, publishing to free subdomains, fair-use limits and moderation.

Version 1.1
Custom domains, PDF uploads, SEO improvements, activity logs, revision history and stronger operational reporting.

Version 1.2
Additional templates, improved blog and media management, and usability refinements.

Version 2.0
Community templates, richer team features and integrations such as forms and analytics, subject to business approval.

Version 3.0
Optional add-ons such as e-commerce, subject to business approval. Core website building stays free.

14. Product Success Metrics
    Metric
    Proposed MVP target

Templates
3–4 approved templates, including the reference template.

Blog
Blog posts published with categories and featured images.

Review turnaround
New websites approved or rejected within 24 hours.

Sign-up to submitted website
A new test user submits a website from a template for publishing without help, in under 15 minutes.

Independent websites
At least two test accounts, each with a published website.

Website data isolation
All defined isolation tests pass.

Routine content updates
Completed without code changes.

Editing experiences
Simple and visual editing both operational.

Publishing
Test websites live on free subdomains over HTTPS.

Abuse controls
Reporting, suspension and fair-use limits pass their tests.

Cost to users
Zero: there is no payment step anywhere in the product.

Platform running cost
All services on free plans; usage below 70% of each allowance.

Critical security issues
Zero unresolved critical or high-severity findings at launch.

15. Technical Deliverables
    Next.js application source code (marketing site, dashboard, editors and public website rendering).
    Node.js backend source code (Route Handlers, Server Actions and service layer).
    Database schema, Prisma migrations and data dictionary.
    Reference template and further approved templates, with assets and licence records.
    Template management and cloning functionality.
    Simple content editor.
    GrapesJS visual editor integration.
    Multi-tenant routing, subdomain and publishing configuration on Vercel.
    Blog management.
    Review queue, moderation console and fair-use limit enforcement.
    Clerk configuration (production instance, sign-up settings and webhooks).
    Vercel project configuration, environment variable list and CI/CD setup.
    Terms of service, acceptable use policy and privacy policy (drafted with legal).
    Technical documentation and user help guides.
    Test cases, test results and UAT sign-off.
    Backup workflow (GitHub Actions to Cloudflare R2), and backup and recovery instructions.
    Usage monitoring and alerts for free-plan allowances.
16. Dependencies and Open Questions
    16.1 Dependencies
    Developers, QA and a template designer are available.
    Vercel (Hobby), Neon, Clerk, Cloudflare and GitHub accounts are set up.
    The platform and sites domains are chosen, checked for trademark conflicts, registered and use Vercel’s nameservers.
    A Neon PostgreSQL database is provisioned through the Vercel Marketplace.
    A Clerk application is set up with development and production instances.
    A team member is assigned to check the review queue and abuse reports every day.
    Template design assets and content are available with redistribution rights.
    Legal has reviewed the terms of service, acceptable use policy and privacy policy.
    The technical lead approves the architecture.
    16.2 Decisions
    Decisions from the review of version 2.0 are recorded in BRD section 12. In summary:
    Topic
    Decision

Funding
Decided later; free plans at launch.

“Built with SmartCMS” link
Yes, on every free website.

Fair-use limits
Starting values in section 5.

Launch area and minimum age
Worldwide; 16 or over.

Domains
Separate platform and sites domains; names to be chosen.

Custom domains
Version 1.1.

Blog
Basic blog in the MVP.

Templates at launch
3–4.

Review
Review before first publication; reports afterwards.

Backups
Daily; 7 daily, 4 weekly, 3 monthly; recovery point 24 hours; recovery time 4 hours.

Vercel plan
Hobby, with Pro as a pre-approved contingency.

Clerk plan
Free (Hobby).

Still open: final domain names, funding once usage nears the free allowances, and staffing of the daily review rota.
16.3 Technical Clarifications

1. Is WordPress built on PHP or Laravel?
   WordPress is built on PHP with its own custom architecture and a MySQL or MariaDB database. It is not built on Laravel, which is a separate PHP framework. SmartCMS follows the WordPress idea – templates plus easy editing – but uses Next.js and Node.js, so it shares neither the language nor the code with WordPress.
2. How does the Node.js backend run on Vercel?
   Vercel does not run a permanently running server. Backend code runs as Vercel Functions on the Node.js runtime, written as Next.js Route Handlers (API endpoints) and Server Actions (form and editor saves). Functions start on demand and scale automatically.
   Business logic lives in a shared TypeScript service layer, so it can move to a standalone Node.js server later if needed.
   Each request is kept short; long tasks are split into steps or run as scheduled jobs.
   Neon’s serverless driver or connection pooling stops many short-lived functions from exhausting database connections.
   NestJS, recommended in version 1.2 of this PRD, is no longer used: one Next.js project keeps deployment on Vercel simple.
   Option
   Notes

Next.js Route Handlers and Server Actions (selected)
Same project and deployment as the frontend; runs natively on Vercel.

Express or NestJS on Vercel Functions
Possible as a separate project, but adds a second deployment to manage.

Standalone Node.js server on another host
Needed only if long-running processes are required; adds a second hosting provider.

Headless CMS (Strapi, Directus, Payload)
Faster start, but less control over multi-tenant isolation and publishing.

3. Where does PostgreSQL run?
   Vercel does not host PostgreSQL itself; its former Vercel Postgres product was replaced by Neon through the Vercel Marketplace. Neon is recommended because it is serverless, creates a database branch for each preview deployment and offers point-in-time restore. Its free plan includes 1 GB of storage, 100 compute hours per month and a 6-hour restore window, so SmartCMS caps revision history and runs its own daily backups. Supabase, also on the Marketplace, is an alternative. Prisma manages the schema and migrations.
4. How do subdomains and custom domains work on Vercel?
   A wildcard domain (for example *.<sites-domain>) is added to the Vercel project. Vercel issues one wildcard certificate for every subdomain, which requires the domain to use Vercel’s nameservers.
   Next.js middleware reads the hostname, looks up the website and serves its pages.
   Custom domains (version 1.1) are added through Vercel’s domain API. The user adds the DNS records shown, and Vercel verifies the domain and issues its certificate.
   The Hobby plan allows 50 custom domains per project; Pro has no fixed limit (soft limit 100,000). Domain additions through the API are rate-limited, currently 100 per hour per team.
   The sites domain is registered on the Public Suffix List to keep websites’ cookies apart.
   Example: the platform on smartcms.com and app.smartcms.com, and user websites on mybakery.smartcms.site. Names are illustrations until availability and trademarks are checked (see BRD section 12.2).
5. What APIs are needed?
   The backend must provide the following APIs. Every protected endpoint must check the user’s platform role, site role and access to the website.
   API group
   Purpose

Account and webhooks
Session checks and Clerk webhooks that sync user records. Sign-up, sign-in and password reset are handled by Clerk.

Collaborators and invitations
Invite, accept, change role, remove and transfer ownership.

Sites and domains
Create, update, archive and delete websites; check and reserve subdomains; manage custom domains.

Templates
Template library, versions and cloning into new websites.

Pages and revisions
Create, edit, draft, publish, unpublish and revision history.

Editor projects
Load and save GrapesJS project data.

Media
Authorised uploads to Cloudflare R2, validation, resizing, browsing, replacement and delivery.

Blog
Create, edit, draft, publish and unpublish posts; manage categories.

Menus, SEO and settings
Navigation, SEO and AEO fields, logos, favicons and brand settings.

Preview and publishing
Protected preview routes, the publish workflow and cache revalidation.

Review queue
Submit a website for review, automated checks, approve or reject with a reason, and owner notifications.

Public content delivery
Read-only, cached delivery of published content.

Moderation and reports
Abuse reports, the moderation queue, suspension and restoration.

Usage and limits
Usage counters and enforcement of fair-use limits.

Activity logs and backups
Audit records, and backup status or verification.

External services needed, all on free plans: Clerk (sign-up, sign-in and user accounts), Vercel Hobby (hosting and domains), Neon (PostgreSQL), Cloudflare R2 (media and backups) and GitHub Actions (scheduled backups). TLS certificates are issued automatically by Vercel. Users pay nothing; platform running costs are described in section 8 of the BRD. 6. Which website instances should be used for testing?
One reference template master record. It is a template, not a live website.
At least two test accounts (User A and User B), each with a website cloned from it, to prove data isolation and independent publishing.
One subdomain for each test website, for example site-a and site-b on the sites domain.
The same setup in separate development, preview and production environments.
Public sign-up opens only after user acceptance testing and legal review are complete. 7. What is GrapesJS?
GrapesJS is an open-source (BSD 3-Clause) JavaScript framework for building drag-and-drop web page editors. It provides a block and component library, a style manager, a layer manager, a device manager for desktop, tablet and mobile views, and a storage manager. It saves pages as structured JSON project data plus HTML and CSS, and it can be integrated with React.
SmartCMS uses it for the visual editor only (FR-096 to FR-107). Project data is stored in the editor_projects table.
It is loaded only in the browser inside the Next.js dashboard (a client-side component), not on the server.
Only Site Owners and Designers can open it.
Saved HTML must be sanitised, and custom code blocks are disabled, to protect against XSS. 8. Will the system use Clerk for authentication?
Yes. Clerk is a hosted authentication and user-management service, not a CMS. It handles public sign-up, sign-in, email verification, social login, sessions and user accounts. SmartCMS handles site roles, website access and all content.
Plan: the free Hobby plan has been selected. It currently covers 50,000 monthly retained users per application; a user counts only if they return at least a day after signing up. Above that, Pro costs $25 per month plus $0.02 per extra retained user. Features that need Pro, such as removing Clerk branding, are not used in the MVP. Check current pricing before launch.
Data: Clerk stores user identity data (such as name, email and sign-in records). Clerk supports a full user-data export on every plan. SmartCMS keeps only the user data it needs and never exposes it publicly.
Security: sign-up is public but protected by email verification and bot protection. The backend verifies the Clerk session token on every protected request.
Site teams: collaborators and site roles are stored in SmartCMS’s own database rather than in Clerk Organizations, which keeps permissions in one place and avoids Clerk’s organisation limits.
Risk: sign-in depends on Clerk’s availability, pricing and terms. Keep the user export available and document an exit plan, such as moving to another authentication provider. 9. Can Vercel be used for deployment?
Yes. Vercel is the selected deployment platform, on the free Hobby plan.
Vercel hosts the whole Next.js application, including the Node.js backend functions. PostgreSQL comes from Neon (through the Vercel Marketplace) and media storage from Cloudflare R2.
Vercel’s Git integration builds every change; each pull request gets a preview deployment and production can be rolled back instantly.
Hobby allowances per month include 100 GB of data transfer, 1 million function invocations, 4 hours of active CPU, 5,000 image transformations and 2 cron jobs, plus 50 custom domains per project. Exceeding an allowance stops that feature until 30 days have passed.
To stay within Hobby: published pages are cached on the CDN, images are processed once at upload with sharp, backups run on GitHub Actions, and usage is monitored with alerts at 70%.
Vercel restricts Hobby to personal, non-commercial use. While on Hobby, SmartCMS shows no adverts and sells nothing, and the upgrade to Vercel Pro ($20 per member per month) is pre-approved as a contingency if Vercel raises the matter or usage nears the allowances.
Check Vercel’s current pricing and terms before launch.
