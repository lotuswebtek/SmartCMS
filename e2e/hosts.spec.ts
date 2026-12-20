import { expect, test } from "@playwright/test";

test("marketing page is served on localhost", async ({ page }) => {
  await page.goto("http://localhost:3000/");
  await expect(
    page.getByRole("heading", { name: "Free websites for everyone" }),
  ).toBeVisible();
});

test("template gallery lists published templates and opens a preview", async ({
  page,
}) => {
  await page.goto("http://localhost:3000/templates");
  await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Reference" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Business" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Portfolio" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Journal" })).toBeVisible();
  await page.goto("http://localhost:3000/templates/business/preview");
  await expect(page.getByText("Live preview of")).toBeVisible();
});

test("report abuse form is public", async ({ page }) => {
  await page.goto("http://localhost:3000/report-abuse");
  await expect(
    page.getByRole("heading", { name: "Report abuse" }),
  ).toBeVisible();
});

test("dashboard redirects signed-out visitors to sign-in", async ({ page }) => {
  await page.goto("http://app.localhost:3000/");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("review queue redirects signed-out visitors to sign-in", async ({
  page,
}) => {
  await page.goto("http://app.localhost:3000/admin/reviews");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("unknown site host shows a branded 404", async ({ page }) => {
  const response = await page.goto("http://site-a.localhost:3000/");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Website not found" }),
  ).toBeVisible();
});

test("unknown site blog is not found", async ({ page }) => {
  const response = await page.goto("http://site-a.localhost:3000/blog");
  expect(response?.status()).toBe(404);
});

test("published posts are public and draft posts stay hidden", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("http://owner-private.localhost:3000/blog", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("link", { name: "Owner Private launch" }),
  ).toBeVisible();
  await expect(page.getByText("Hidden draft post")).toHaveCount(0);

  await page.goto("http://owner-private.localhost:3000/blog/category/news", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByRole("heading", { name: "News" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Owner Private launch" }),
  ).toBeVisible();

  const draft = await page.goto(
    "http://owner-private.localhost:3000/blog/hidden-draft-post",
    { waitUntil: "domcontentloaded" },
  );
  expect(draft?.status()).toBe(404);
});

test("admin access API returns 401 or 403 when signed out", async ({
  request,
}) => {
  const response = await request.get("http://127.0.0.1:3000/api/admin/access", {
    headers: { Host: "app.localhost:3000" },
  });
  expect([401, 403]).toContain(response.status());
});

test("sign-up page is available on the app host", async ({ page }) => {
  await page.goto("http://app.localhost:3000/sign-up");
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
});

test("admin page redirects signed-out visitors to sign-in", async ({
  page,
}) => {
  await page.goto("http://app.localhost:3000/admin");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("invitation accept redirects signed-out visitors to sign-in", async ({
  page,
}) => {
  await page.goto("http://app.localhost:3000/invitations/accept?token=demo");
  await expect(page).toHaveURL(/\/sign-in/);
});
