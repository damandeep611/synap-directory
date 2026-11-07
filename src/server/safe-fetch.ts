import "server-only";
import { lookup } from "node:dns/promises";
import { isHttpUrl, isPrivateIp } from "@/lib/url";

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8000;
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB of HTML is plenty for meta tags

async function assertPublicHost(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new Error("That address is not allowed");
  }
  const addresses = await lookup(host, { all: true });
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
    throw new Error("That address is not allowed");
  }
}

/**
 * Fetch an external page for metadata scraping:
 * http(s) only, public IPs only (checked on every redirect hop),
 * 8s timeout, 2 MB body cap.
 */
export async function fetchPublicHtml(rawUrl: string, headers: HeadersInit): Promise<{ html: string; finalUrl: string }> {
  let current = rawUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isHttpUrl(current)) throw new Error("Only http(s) links are supported");
    const url = new URL(current);
    await assertPublicHost(url);

    const res = await fetch(url, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new Error("Redirect without a location");
      current = new URL(location, url).toString();
      continue;
    }

    if (!res.ok) throw new Error(`The site responded with ${res.status}`);

    const reader = res.body?.getReader();
    if (!reader) return { html: "", finalUrl: current };

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
    const html = new TextDecoder().decode(Buffer.concat(chunks));
    return { html, finalUrl: current };
  }

  throw new Error("Too many redirects");
}
