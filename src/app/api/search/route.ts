import { NextResponse } from "next/server";
import { quickSearch } from "@/lib/queries/search";
import { getClientIpHash, rateLimit } from "@/lib/rate-limit";
import { getViewer } from "@/lib/viewer";

export async function GET(req: Request) {
  try {
    const ipHash = await getClientIpHash();
    const { ok } = await rateLimit(`search:${ipHash}`, 60, 60);
    if (!ok) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? "";
    const mode = searchParams.get("mode") ?? "quick";

    if (mode !== "quick") {
      return NextResponse.json(
        { error: "Unsupported search mode" },
        { status: 400 }
      );
    }

    const viewer = await getViewer();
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
