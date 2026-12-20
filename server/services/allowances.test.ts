import { describe, expect, it } from "vitest";
import { allowanceAlerts, DEFAULT_ALLOWANCES } from "./allowances";

describe("allowanceAlerts", () => {
  it("flags usage at 70 percent of a free-plan allowance", () => {
    const rows = allowanceAlerts({
      ...DEFAULT_ALLOWANCES,
      vercelUsed: 700_000,
    });
    expect(rows.find((row) => row.key === "vercel")?.alert).toBe(true);
    expect(rows.find((row) => row.key === "clerk")?.alert).toBe(false);
  });
});
