import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { gaInitScript, isMeasuredHost, isMeasuredPath, UNMEASURED_PATHS } from "@/lib/analytics/gtag";

describe("which hosts are measured", () => {
  it("is only the live site by default", () => {
    for (const unset of ["", "  "]) {
      expect(isMeasuredHost("www.triviumsports.com", unset)).toBe(true);
      for (const host of [
        "localhost",
        "127.0.0.1",
        "triviumsportsfrontend.vercel.app",
        "triviumsportsfrontend-git-main.vercel.app",
        "www.triviumsports.com.example.com",
        "",
      ]) {
        expect(isMeasuredHost(host, unset), host).toBe(false);
      }
    }
  });

  it("follows the setting, which replaces the default", () => {
    const allowed = "www.example.com, Example.com";
    expect(isMeasuredHost("www.example.com", allowed)).toBe(true);
    expect(isMeasuredHost("example.com", allowed)).toBe(true);
    expect(isMeasuredHost("www.triviumsports.com", allowed)).toBe(false);
    expect(isMeasuredHost("", "www.example.com,")).toBe(false);
  });
});

const measured = ["/", "/coaches", "/blog", "/blog/a-post", "/blog/preview-of-the-season", "/invited", "/dashboards"];
const unmeasured = UNMEASURED_PATHS.flatMap((path) => [path, `${path}/anything/below`]);

describe("which pages are measured", () => {
  it("covers staff and private pages with everything below them", () => {
    expect(UNMEASURED_PATHS).toEqual(expect.arrayContaining(["/login", "/dashboard"]));
    for (const path of measured) expect(isMeasuredPath(path), path).toBe(true);
    for (const path of unmeasured) expect(isMeasuredPath(path), path).toBe(false);
  });

  it("keeps the switch that gtag.js reads in step with the address", () => {
    const window: Record<string, unknown> & { location: { pathname: string } } = { location: { pathname: "/" } };
    const sandbox = Object.assign(window, { window });
    runInNewContext(gaInitScript("G-TEST"), sandbox);
    expect(sandbox.dataLayer).toHaveLength(2);
    for (const path of [...measured, ...unmeasured, "/"]) {
      window.location.pathname = path;
      expect(window["ga-disable-G-TEST"], path).toBe(!isMeasuredPath(path));
    }
  });
});
