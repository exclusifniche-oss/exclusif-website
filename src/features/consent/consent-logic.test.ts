import { describe, expect, it } from "vitest";
import {
  acceptAll,
  allowed,
  categoriesFor,
  cookieDomains,
  cookiesToClear,
  decision,
  rejectAll,
  shouldAsk,
  withdrawn,
  type Tracking,
} from "./consent-logic";

const none: Tracking = { ga4Id: null, metaPixelId: null };
const ga: Tracking = { ga4Id: "G-ABC1234", metaPixelId: null };
const both: Tracking = { ga4Id: "G-ABC1234", metaPixelId: "123456789" };
const at = new Date("2026-12-13T08:00:00Z");

describe("cookie consent", () => {
  it("never asks, and never loads anything, without an ID", () => {
    expect(categoriesFor(none)).toEqual([]);
    expect(shouldAsk(null, none)).toBe(false);
    expect(allowed(decision(acceptAll(none), none, at), none)).toEqual({ analytics: false, marketing: false });
  });

  it("asks about the kinds of cookie this build has, until the visitor decides", () => {
    expect(categoriesFor(both)).toEqual(["analytics", "marketing"]);
    expect(shouldAsk(null, ga)).toBe(true);
    expect(shouldAsk(decision(rejectAll(), ga, at), ga)).toBe(false);
  });

  it("asks again when a new kind of cookie is added", () => {
    const yesToAnalytics = decision(acceptAll(ga), ga, at);
    expect(shouldAsk(yesToAnalytics, both)).toBe(true);
    // The earlier yes still stands for what it covered.
    expect(allowed(yesToAnalytics, both)).toEqual({ analytics: true, marketing: false });
  });

  it("loads only what was accepted", () => {
    expect(allowed(null, both)).toEqual({ analytics: false, marketing: false });
    expect(allowed(decision(rejectAll(), both, at), both)).toEqual({ analytics: false, marketing: false });
    expect(allowed(decision(acceptAll(both), both, at), both)).toEqual({ analytics: true, marketing: true });
    expect(allowed(decision({ analytics: true, marketing: false }, both, at), both)).toEqual({
      analytics: true,
      marketing: false,
    });
  });

  it("cannot say yes to a service the build does not have", () => {
    expect(decision({ analytics: true, marketing: true }, ga, at)).toMatchObject({
      analytics: true,
      marketing: false,
      asked: ["analytics"],
    });
  });

  it("notices a yes becoming a no", () => {
    const yes = decision(acceptAll(both), both, at);
    expect(withdrawn(yes, { analytics: false, marketing: true })).toEqual(["analytics"]);
    expect(withdrawn(yes, rejectAll())).toEqual(["analytics", "marketing"]);
    expect(withdrawn(null, rejectAll())).toEqual([]);
    expect(withdrawn(decision(rejectAll(), both, at), acceptAll(both))).toEqual([]);
  });

  it("clears only the withdrawn service's cookies", () => {
    const jar = "__Host-session=1; _ga=GA1.1.2; _ga_ABC1234=GS1; _gid=x; _fbp=fb.1; exclusif-bag=1";
    expect(cookiesToClear(jar, ["analytics"])).toEqual(["_ga", "_ga_ABC1234", "_gid"]);
    expect(cookiesToClear(jar, ["marketing"])).toEqual(["_fbp"]);
    expect(cookiesToClear(jar, [])).toEqual([]);
  });

  it("knows the domains a script may have set its cookies on", () => {
    expect(cookieDomains("www.exclusifniche.co.tz")).toEqual([
      "www.exclusifniche.co.tz",
      ".exclusifniche.co.tz",
      ".co.tz",
      ".www.exclusifniche.co.tz",
    ]);
    expect(cookieDomains("localhost")).toEqual(["localhost", ".localhost"]);
  });
});
