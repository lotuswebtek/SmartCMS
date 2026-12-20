-- Second line of defence: site-specific rows are visible only when their site ID
-- is present in the transaction-local setting app.current_site_ids.
-- The service layer sets that value with set_config(..., true) before querying.

CREATE OR REPLACE FUNCTION app_current_site_ids()
RETURNS text[]
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    string_to_array(NULLIF(current_setting('app.current_site_ids', true), ''), ','),
    ARRAY[]::text[]
  );
$$;

ALTER TABLE "sites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sites" FORCE ROW LEVEL SECURITY;
CREATE POLICY sites_isolation ON "sites"
  USING ("id" = ANY (app_current_site_ids()))
  WITH CHECK ("id" = ANY (app_current_site_ids()));

ALTER TABLE "site_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_members" FORCE ROW LEVEL SECURITY;
CREATE POLICY site_members_isolation ON "site_members"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invitations" FORCE ROW LEVEL SECURITY;
CREATE POLICY invitations_isolation ON "invitations"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "domains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "domains" FORCE ROW LEVEL SECURITY;
CREATE POLICY domains_isolation ON "domains"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pages" FORCE ROW LEVEL SECURITY;
CREATE POLICY pages_isolation ON "pages"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "page_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "page_versions" FORCE ROW LEVEL SECURITY;
CREATE POLICY page_versions_isolation ON "page_versions"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "posts" FORCE ROW LEVEL SECURITY;
CREATE POLICY posts_isolation ON "posts"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "post_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_categories" FORCE ROW LEVEL SECURITY;
CREATE POLICY post_categories_isolation ON "post_categories"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "media" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "media" FORCE ROW LEVEL SECURITY;
CREATE POLICY media_isolation ON "media"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "menus" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "menus" FORCE ROW LEVEL SECURITY;
CREATE POLICY menus_isolation ON "menus"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "site_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_settings" FORCE ROW LEVEL SECURITY;
CREATE POLICY site_settings_isolation ON "site_settings"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "editor_projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "editor_projects" FORCE ROW LEVEL SECURITY;
CREATE POLICY editor_projects_isolation ON "editor_projects"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "site_reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_reviews" FORCE ROW LEVEL SECURITY;
CREATE POLICY site_reviews_isolation ON "site_reviews"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "abuse_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "abuse_reports" FORCE ROW LEVEL SECURITY;
CREATE POLICY abuse_reports_isolation ON "abuse_reports"
  USING ("siteId" = ANY (app_current_site_ids()))
  WITH CHECK ("siteId" = ANY (app_current_site_ids()));

ALTER TABLE "activity_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "activity_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY activity_logs_isolation ON "activity_logs"
  USING (
    "siteId" IS NULL
    OR "siteId" = ANY (app_current_site_ids())
  )
  WITH CHECK (
    "siteId" IS NULL
    OR "siteId" = ANY (app_current_site_ids())
  );
