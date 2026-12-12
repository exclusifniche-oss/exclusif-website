import { describe, expect, it } from "vitest";
import { canonicalRedirect, requestHost } from "./canonical-host";

describe("canonical host", () => {
  it("sends www to the bare domain with the path and query kept", () => {
    expect(canonicalRedirect("www.exclusifniche.co.tz", "/fragrances/oud?size=50")).toBe(
      "https://exclusifniche.co.tz/fragrances/oud?size=50",
    );
  });

  it("reads the browser's host from a proxy list, any case, any port", () => {
    expect(requestHost("WWW.ExclusifNiche.co.tz:443, proxy.local")).toBe("www.exclusifniche.co.tz");
    expect(canonicalRedirect("WWW.exclusifniche.co.tz:443, proxy", "/")).toBe("https://exclusifniche.co.tz/");
  });

  it("leaves the bare domain, the old name and localhost alone", () => {
    expect(canonicalRedirect("exclusifniche.co.tz", "/")).toBeNull();
    expect(canonicalRedirect("www.example.co.tz", "/")).toBeNull();
    expect(canonicalRedirect("localhost:3000", "/")).toBeNull();
    expect(canonicalRedirect(null, "/")).toBeNull();
  });
});
