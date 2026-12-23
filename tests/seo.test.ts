import { afterEach, describe, expect, it, vi } from "vitest";
import { absoluteUrl, CANONICAL_ORIGIN, organizationJsonLd, siteUrl, websiteJsonLd } from "@/lib/seo";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("canonical chap.co.ke origin", () => {
  it("always uses chap.co.ke in production even when a deployment host is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://chap-3ckk.vercel.app");
    vi.stubEnv("APP_URL", "https://chap-3ckk.vercel.app");
    expect(siteUrl()).toBe(CANONICAL_ORIGIN);
    expect(absoluteUrl("/blog")).toBe("https://chap.co.ke/blog");
  });

  it("normalises www and http variants to the apex https domain", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://www.chap.co.ke/");
    vi.stubEnv("APP_URL", "");
    expect(siteUrl()).toBe("https://chap.co.ke");
  });

  it("keeps localhost for local development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000/");
    vi.stubEnv("APP_URL", "");
    expect(siteUrl()).toBe("http://localhost:3000");
  });

  it("emits canonical chap.co.ke URLs in structured data", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://chap-3ckk.vercel.app");
    const org = organizationJsonLd();
    expect(org.url).toBe("https://chap.co.ke");
    expect(org["@id"]).toBe("https://chap.co.ke/#organization");
    const site = websiteJsonLd();
    expect(site.url).toBe("https://chap.co.ke");
    expect(site.potentialAction.target.urlTemplate).toBe("https://chap.co.ke/products?q={search_term_string}");
  });
});
