import * as cheerio from "cheerio";
import { normaliseTag } from "./tags";

export interface FetchedMetadata {
  title: string;
  description: string;
  imageUrl: string | null;
  suggestedTags: string[];
  sourceLabel?: string;
}

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

function resolveRelativeUrl(raw: string | undefined, baseUrl: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  try {
    return new URL(trimmed, new URL(baseUrl).origin).toString();
  } catch {
    return null;
  }
}

async function fetchGitHubMeta(
  owner: string,
  repo: string
): Promise<{ description?: string; topics: string[] }> {
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "devbin-metadata-fetcher",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { topics: [] };
    const data = (await res.json()) as {
      description?: string | null;
      topics?: unknown;
    };
    const topics = Array.isArray(data.topics)
      ? data.topics
          .filter((t): t is string => typeof t === "string")
          .map(normaliseTag)
          .filter(Boolean)
      : [];
    return {
      description: data.description ?? undefined,
      topics,
    };
  } catch {
    return { topics: [] };
  }
}

async function fetchHuggingFaceMeta(
  kind: "models" | "spaces",
  id: string
): Promise<{ tags: string[] }> {
  try {
    const res = await fetch(`https://huggingface.co/api/${kind}/${id}`, {
      headers: { "User-Agent": "devbin-metadata-fetcher" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { tags: [] };
    const data = (await res.json()) as {
      pipeline_tag?: string | null;
      tags?: unknown;
    };
    const rawTags: string[] = [];
    if (typeof data.pipeline_tag === "string" && data.pipeline_tag) {
      rawTags.push(data.pipeline_tag);
    }
    if (Array.isArray(data.tags)) {
      for (const t of data.tags) {
        if (typeof t !== "string") continue;
        // Skip internal HF metadata prefixes like region:us, arxiv:..., license:...
        if (t.includes(":")) continue;
        if (t === "endpoints_compatible" || t === "autotrain_compatible") continue;
        rawTags.push(t);
        if (rawTags.length >= 6) break;
      }
    }
    const clean = Array.from(
      new Set(rawTags.map(normaliseTag).filter(Boolean))
    );
    return { tags: clean };
  } catch {
    return { tags: [] };
  }
}

/**
 * Fetches page metadata (og:title, og:description, og:image, favicon)
 * plus GitHub topics or Hugging Face tags when applicable.
 * Never throws; returns partial data on failure.
 */
export async function fetchUrlMetadata(rawUrl: string): Promise<FetchedMetadata> {
  const url = /^https?:\/\//i.test(rawUrl.trim())
    ? rawUrl.trim()
    : `https://${rawUrl.trim()}`;

  let title = "";
  let description = "";
  let imageUrl: string | null = null;
  let suggestedTags: string[] = [];
  let sourceLabel: string | undefined;

  let parsed: URL | null = null;
  try {
    parsed = new URL(url);
  } catch {
    return { title: "", description: "", imageUrl: null, suggestedTags: [] };
  }

  const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);

  // Kick off HTML fetch + optional API enrichment in parallel
  const htmlPromise = (async () => {
    try {
      const response = await fetch(url, {
        headers: BROWSER_HEADERS,
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return;
      const html = await response.text();
      const $ = cheerio.load(html);

      title = (
        $('meta[property="og:title"]').attr("content") ||
        $("title").text() ||
        ""
      ).trim();

      description = (
        $('meta[property="og:description"]').attr("content") ||
        $('meta[name="description"]').attr("content") ||
        ""
      ).trim();

      const rawImage =
        $('meta[property="og:image"]').attr("content") ||
        $('meta[name="twitter:image"]').attr("content") ||
        $('link[rel="icon"]').attr("href") ||
        $('link[rel="shortcut icon"]').attr("href");

      imageUrl = resolveRelativeUrl(rawImage, url);
    } catch {
      // Return partial data
    }
  })();

  const enrichPromise = (async () => {
    if (host === "github.com" && segments.length >= 2) {
      const [owner, repo] = segments;
      const gh = await fetchGitHubMeta(owner, repo);
      if (gh.topics.length > 0) {
        suggestedTags = gh.topics;
        sourceLabel = `Topics from GitHub: ${gh.topics.join(", ")}`;
      }
      if (!description && gh.description) {
        description = gh.description;
      }
      if (!title) {
        title = repo;
      }
    } else if (host === "huggingface.co" && segments.length >= 2) {
      if (segments[0] === "spaces" && segments.length >= 3) {
        const hf = await fetchHuggingFaceMeta(
          "spaces",
          `${segments[1]}/${segments[2]}`
        );
        suggestedTags = hf.tags;
        if (hf.tags.length > 0) {
          sourceLabel = `Tags from Hugging Face: ${hf.tags.join(", ")}`;
        }
      } else if (segments[0] !== "spaces") {
        const hf = await fetchHuggingFaceMeta(
          "models",
          `${segments[0]}/${segments[1]}`
        );
        suggestedTags = hf.tags;
        if (hf.tags.length > 0) {
          sourceLabel = `Tags from Hugging Face: ${hf.tags.join(", ")}`;
        }
      }
    }
  })();

  await Promise.all([htmlPromise, enrichPromise]);

  // Clean GitHub title format ("GitHub - owner/repo: desc" -> "repo" if needed)
  if (host === "github.com" && segments.length >= 2 && title.startsWith("GitHub - ")) {
    title = segments[1];
  }

  return {
    title: title || parsed.hostname.replace(/^www\./i, ""),
    description,
    imageUrl,
    suggestedTags,
    sourceLabel,
  };
}
