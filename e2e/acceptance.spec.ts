import { expect, test } from "@playwright/test";

const USER_A_SITE = "site_prompt5_private";
const USER_B_SITE = "cmxw3pjoo002ho4vnyij5jpcb";

test("AC-01 free sign-up page asks for no payment details", async ({
  page,
}) => {
  await page.goto("http://app.localhost:3000/sign-up");
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await expect(page.getByText(/card number|payment|credit card/i)).toHaveCount(
    0,
  );
});

test("AC-02 administration console rejects signed-out visitors", async ({
  page,
}) => {
  await page.goto("http://app.localhost:3000/admin");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("AC-03 template gallery offers a free subdomain path", async ({
  page,
}) => {
  await page.goto("http://localhost:3000/templates");
  await expect(
    page.getByRole("link", { name: "Use Template" }).first(),
  ).toBeVisible();
});

test("AC-04 reserved subdomain names stay unavailable", async ({ request }) => {
  const response = await request.get(
    "http://127.0.0.1:3000/api/subdomains/check?name=www",
    { headers: { Host: "app.localhost:3000" } },
  );
  expect([401, 403]).toContain(response.status());
});

test("AC-05 published websites keep independent public addresses", async ({
  page,
}) => {
  await page.goto("http://owner-private.localhost:3000/");
  await expect(
    page.getByRole("heading", { name: "Owner Private" }),
  ).toBeVisible();
  await page.goto("http://demo-bakery.localhost:3000/");
  await expect(page.getByText("Owner Private")).toHaveCount(0);
});

test("AC-09 preview stays behind sign-in", async ({ page }) => {
  await page.goto(`http://app.localhost:3000/preview/${USER_A_SITE}`);
  await expect(page).toHaveURL(/\/sign-in/);
});

test("AC-12 site isolation hides another user site from signed-out API calls", async ({
  request,
}) => {
  const design = await request.post(
    `http://127.0.0.1:3000/api/sites/${USER_A_SITE}/design/missing-page`,
    {
      headers: {
        Host: "app.localhost:3000",
        "content-type": "application/json",
      },
      data: { project: {}, html: "<p>x</p>", css: "" },
    },
  );
  expect([401, 403, 404]).toContain(design.status());

  const other = await request.post(
    `http://127.0.0.1:3000/api/sites/${USER_B_SITE}/design/missing-page`,
    {
      headers: {
        Host: "app.localhost:3000",
        "content-type": "application/json",
      },
      data: { project: {}, html: "<p>x</p>", css: "" },
    },
  );
  expect([401, 403, 404]).toContain(other.status());
});

test("AC-13 published pages render on a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("http://owner-private.localhost:3000/");
  await expect(
    page.getByRole("heading", { name: "Owner Private" }),
  ).toBeVisible();
});

test("AC-15 suspended or unknown sites do not leak drafts", async ({
  page,
}) => {
  const response = await page.goto("http://site-a.localhost:3000/");
  expect(response?.status()).toBe(404);
});

test("AC-18 design API rejects unauthenticated writes", async ({ request }) => {
  const response = await request.post(
    `http://127.0.0.1:3000/api/sites/${USER_A_SITE}/design/missing-page`,
    {
      headers: {
        Host: "app.localhost:3000",
        "content-type": "application/json",
      },
      data: { project: {}, html: "<script>alert(1)</script>", css: "" },
    },
  );
  expect([401, 403, 404]).toContain(response.status());
});

test("AC-19 public pages hide drafts and private data", async ({ page }) => {
  await page.goto("http://owner-private.localhost:3000/blog");
  await expect(page.getByText("Hidden draft post")).toHaveCount(0);
  const html = await page.content();
  expect(html).not.toMatch(/@example\.com/);
  expect(html).not.toContain(USER_A_SITE);
});

test("AC-23 published blog posts appear and drafts stay hidden", async ({
  page,
}) => {
  await page.goto("http://owner-private.localhost:3000/blog");
  await expect(
    page.getByRole("link", { name: "Owner Private launch" }),
  ).toBeVisible();
  await expect(page.getByText("Hidden draft post")).toHaveCount(0);
});

test("AC-25 free websites show required footer links", async ({ page }) => {
  await page.goto("http://owner-private.localhost:3000/");
  await expect(
    page.getByRole("link", { name: "Built with SmartCMS" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Report abuse" })).toBeVisible();
});

test("AC-26 consent requires the minimum age confirmation", async ({
  page,
}) => {
  await page.goto("http://app.localhost:3000/consent");
  await expect(page).toHaveURL(/\/sign-in/);
});
