import { NextResponse } from "next/server";
import { quickSearch } from "@/lib/queries/search";
import { getClientIpHash, rateLimit } from "@/lib/rate-limit";
import { hybridSearch } from "@/lib/search";
import { getViewer } from "@/lib/viewer";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? "";
    const mode = searchParams.get("mode") ?? "quick";
    const scope = searchParams.get("scope") ?? undefined;

    if (mode !== "quick" && mode !== "hybrid") {
      return NextResponse.json(
        { error: "Unsupported search mode" },
        { status: 400 }
      );
    }

    const ipHash = await getClientIpHash();
    const limit = mode === "hybrid" ? 30 : 60;
    const { ok } = await rateLimit(`search:${mode}:${ipHash}`, limit, 60);
    if (!ok) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429 }
      );
    }

    const viewer = await getViewer();

    if (mode === "hybrid") {
      const result = await hybridSearch(viewer, q, { limit: 10, scope });
      return NextResponse.json(result);
    }

    const result = await quickSearch(viewer, q);
    return NextResponse.json(result);
  } catch (err) {
    console.error("GET /api/search failed:", err);
    return NextResponse.json(
      { error: "Search failed" },
      { status: 500 }
    );
  }
}
