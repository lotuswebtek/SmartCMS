import { describe, expect, it } from "vitest";
import {
  assertRowsBelongToSite,
  filterRowsForSite,
  withSiteId,
} from "./site-scope";

const rows = [
  { id: "page-a", siteId: "site-a", title: "Home A" },
  { id: "page-b", siteId: "site-b", title: "Home B" },
];

describe("site-scoped query helper", () => {
  it("adds the requested siteId to every query filter", () => {
    expect(withSiteId("site-a", { status: "PUBLISHED" })).toEqual({
      status: "PUBLISHED",
      siteId: "site-a",
    });
  });

  it("cannot return rows from another site", () => {
    expect(filterRowsForSite(rows, "site-a")).toEqual([
      { id: "page-a", siteId: "site-a", title: "Home A" },
    ]);
  });

  it("throws if a result set contains another site’s rows", () => {
    expect(() => assertRowsBelongToSite(rows, "site-a")).toThrow(
      /cannot return rows from another site|refused to return rows from another site/,
    );
  });
});
