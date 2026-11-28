export type KindPatternCandidate = {
  id: string;
  name: string;
  slug: string;
  hasContent: boolean;
  urlPattern: string | null;
};

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function globToRegex(pattern: string): RegExp {
  const parts = pattern.split("*").map(escapeRegex);
  const regexStr = `^${parts.join("[^/]+")}(?:/.*)?$`;
  return new RegExp(regexStr, "i");
}

/**
 * Matches a URL against kinds' `urlPattern` globs (`*` = one path segment)
 * using `host + pathname` without `www.`.
 * Returns the matched kind and host, or null if none match.
 */
export function detectKindFromUrl<T extends KindPatternCandidate>(
  rawUrl: string,
  kinds: T[]
): { kind: T; matchedHost: string } | null {
  let url: URL;
  try {
    const withProto = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    url = new URL(withProto);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  const pathname = url.pathname.replace(/\/+$/, "");
  const target = `${host}${pathname}`;

  // Sort more specific patterns (more literal characters) first
  const candidates = kinds
    .filter((k) => Boolean(k.urlPattern && k.urlPattern.trim()))
    .sort((a, b) => {
      const aLit = (a.urlPattern ?? "").replace(/\*/g, "").length;
      const bLit = (b.urlPattern ?? "").replace(/\*/g, "").length;
      return bLit - aLit;
    });

  for (const kind of candidates) {
    const pattern = kind.urlPattern!.trim().replace(/^www\./i, "");
    const re = globToRegex(pattern);
    if (re.test(target)) {
      return { kind, matchedHost: host };
    }
  }

  return null;
}

export function extractDomain(rawUrl: string): string | null {
  try {
    const withProto = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const url = new URL(withProto);
    return url.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return null;
  }
}
