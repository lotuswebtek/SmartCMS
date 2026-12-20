import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  { name: "home", url: "http://localhost:3000/" },
  { name: "templates", url: "http://localhost:3000/templates" },
  { name: "how it works", url: "http://localhost:3000/how-it-works" },
  { name: "help centre", url: "http://localhost:3000/help" },
  { name: "terms", url: "http://localhost:3000/terms" },
  { name: "privacy", url: "http://localhost:3000/privacy" },
  { name: "sign in", url: "http://app.localhost:3000/sign-in" },
  { name: "published site", url: "http://owner-private.localhost:3000/" },
];

for (const pageInfo of PAGES) {
  test(`axe scan has no serious issues on ${pageInfo.name}`, async ({
    page,
  }) => {
    await page.goto(pageInfo.url, { waitUntil: "domcontentloaded" });
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    const serious = results.violations.filter(
      (violation) =>
        violation.impact === "serious" || violation.impact === "critical",
    );
    expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  });
}
