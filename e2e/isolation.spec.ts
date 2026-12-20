import { expect, test } from "@playwright/test";

const USER_A_SITE = "site_prompt5_private";

test("AC-12 isolation API rejects User B style access without a session", async ({
  request,
}) => {
  const endpoints = [
    {
      method: "get" as const,
      url: "http://127.0.0.1:3000/api/account/export",
    },
    {
      method: "get" as const,
      url: `http://127.0.0.1:3000/api/subdomains/check?name=taken-name`,
    },
  ];

  for (const endpoint of endpoints) {
    const response = await request.get(endpoint.url, {
      headers: { Host: "app.localhost:3000" },
    });
    expect([401, 403, 404, 405]).toContain(response.status());
  }

  const write = await request.post(
    `http://127.0.0.1:3000/api/sites/${USER_A_SITE}/design/missing-page`,
    {
      headers: {
        Host: "app.localhost:3000",
        "content-type": "application/json",
      },
      data: { project: {}, html: "<p>nope</p>", css: "" },
    },
  );
  expect([401, 403, 404]).toContain(write.status());
});
