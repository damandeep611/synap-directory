import * as cheerio from "cheerio";
import { uploadImageFromUrl } from "./cloudinary";

export interface FetchedMetadata {
  title: string;
  description: string;
  imageUrl: string | null;
}

export async function fetchUrlMetadata(url: string): Promise<FetchedMetadata> {
  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch URL: ${response.statusText} (${response.status})`);
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  const title = (
    $('meta[property="og:title"]').attr("content") ||
    $("title").text() ||
    "Untitled"
  ).trim();

  const description = (
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="description"]').attr("content") ||
    ""
  ).trim();

  let rawImageUrl =
    $('meta[property="og:image"]').attr("content") ||
    $('meta[name="twitter:image"]').attr("content") ||
    $('link[rel="icon"]').attr("href");

  let finalImageUrl: string | null = null;
  if (rawImageUrl) {
    if (!rawImageUrl.startsWith("http")) {
      try {
        const urlObj = new URL(url);
        rawImageUrl = new URL(rawImageUrl, urlObj.origin).toString();
      } catch {
        rawImageUrl = undefined;
      }
    }
    if (rawImageUrl) {
      finalImageUrl = await uploadImageFromUrl(rawImageUrl, "devbin");
    }
  }

  return {
    title,
    description,
    imageUrl: finalImageUrl,
  };
}
