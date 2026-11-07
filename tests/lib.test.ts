import { describe, expect, test } from "bun:test";
import { duplicateKey, httpUrlSchema, isCloudinaryUrl, isHttpUrl, isPrivateIp } from "../src/lib/url";
import { isReservedSlug, slugify } from "../src/lib/slug";
import { cleanText, submissionSchema } from "../src/lib/submission-schema";
import { CATEGORY_ICONS, resolveCategoryIcon } from "../src/lib/icons";

describe("isHttpUrl / httpUrlSchema", () => {
  test("accepts normal web links", () => {
    expect(isHttpUrl("https://example.com/a?b=1")).toBe(true);
    expect(isHttpUrl("http://example.com")).toBe(true);
  });

  test("rejects dangerous or non-web schemes", () => {
    for (const bad of ["javascript:alert(1)", "file:///etc/passwd", "data:text/html,hi", "ftp://x.com", "not a url", ""]) {
      expect(isHttpUrl(bad)).toBe(false);
      expect(httpUrlSchema.safeParse(bad).success).toBe(false);
    }
  });

  test("trims whitespace", () => {
    expect(httpUrlSchema.parse("  https://example.com  ")).toBe("https://example.com");
  });
});

describe("duplicateKey", () => {
  test("is exact (only trims)", () => {
    expect(duplicateKey(" https://a.com/x ")).toBe("https://a.com/x");
    expect(duplicateKey("https://a.com/x")).not.toBe(duplicateKey("https://a.com/x/"));
  });
});

describe("isPrivateIp (SSRF guard)", () => {
  test("blocks internal addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) {
      expect(isPrivateIp(ip)).toBe(true);
    }
  });

  test("allows public addresses", () => {
    for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"]) {
      expect(isPrivateIp(ip)).toBe(false);
    }
  });
});

describe("isCloudinaryUrl", () => {
  test("only https res.cloudinary.com", () => {
    expect(isCloudinaryUrl("https://res.cloudinary.com/demo/image/upload/x.png")).toBe(true);
    expect(isCloudinaryUrl("http://res.cloudinary.com/x.png")).toBe(false);
    expect(isCloudinaryUrl("https://evil.com/res.cloudinary.com/x.png")).toBe(false);
    expect(isCloudinaryUrl(null)).toBe(false);
  });
});

describe("slugify / reserved slugs", () => {
  test("slugifies names", () => {
    expect(slugify("  Web3 Tools! ")).toBe("web3-tools");
    expect(slugify("AI -- & ML")).toBe("ai-ml");
    expect(slugify("!!!")).toBe("");
  });

  test("route names are reserved", () => {
    expect(isReservedSlug(slugify("Prompts"))).toBe(true);
    expect(isReservedSlug(slugify("Admin"))).toBe(true);
    expect(isReservedSlug(slugify("Design"))).toBe(false);
  });
});

describe("submission validation", () => {
  test("valid link submission", () => {
    const r = submissionSchema.safeParse({ kind: "link", url: "https://tool.dev", title: "Tool" });
    expect(r.success).toBe(true);
  });

  test("rejects javascript: links", () => {
    const r = submissionSchema.safeParse({ kind: "link", url: "javascript:alert(1)", title: "x" });
    expect(r.success).toBe(false);
  });

  test("honeypot filled = rejected", () => {
    const r = submissionSchema.safeParse({ kind: "link", url: "https://tool.dev", title: "Tool", website: "spam" });
    expect(r.success).toBe(false);
  });

  test("prompt needs content and description, within limits", () => {
    expect(submissionSchema.safeParse({ kind: "prompt", title: "P", description: "d" }).success).toBe(false);
    expect(submissionSchema.safeParse({ kind: "prompt", title: "P", description: "d", content: "x".repeat(20_001) }).success).toBe(false);
    expect(submissionSchema.safeParse({ kind: "prompt", title: "P", description: "d", content: "hello" }).success).toBe(true);
  });

  test("whitespace-only title is rejected", () => {
    expect(submissionSchema.safeParse({ kind: "link", url: "https://a.dev", title: "   " }).success).toBe(false);
  });

  test("cleanText strips control and bidi characters", () => {
    expect(cleanText("he\u0000llo\u202E world\n")).toBe("hello world");
  });
});

describe("category icons", () => {
  test("resolves names case/dash-insensitively and falls back to Hash", () => {
    expect(resolveCategoryIcon("cpu")).toBe(CATEGORY_ICONS.Cpu);
    expect(resolveCategoryIcon("layout-grid")).toBe(CATEGORY_ICONS.LayoutGrid);
    expect(resolveCategoryIcon("does-not-exist")).toBe(CATEGORY_ICONS.Hash);
    expect(resolveCategoryIcon(null)).toBe(CATEGORY_ICONS.Hash);
  });
});
