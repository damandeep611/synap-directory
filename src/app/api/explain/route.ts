import { NextResponse } from "next/server";
import { z } from "zod";
import { GeminiError, streamExplanation } from "@/lib/ai/gemini";
import { getBookmarksByIdsForExplain } from "@/lib/queries/bookmarks";
import { rateLimit } from "@/lib/rate-limit";
import { getViewer } from "@/lib/viewer";

const explainBodySchema = z.object({
  query: z.string().trim().min(1).max(500),
  ids: z.array(z.string().trim().min(1)).min(1).max(10),
});

const SYSTEM_INSTRUCTION = `You help a developer choose tools from their personal bookmark library.
You will get the developer's request and a numbered list of bookmarks (id, title, kind, category, description, notes).
Only talk about the bookmarks in the list. Never invent tools, links or facts that are not in the list.
Answer in JSON Lines, nothing else:
- First line: {"summary": "<2 to 4 sentences. Recommend which bookmarks to use for what, in order of usefulness. Mention them by title.>"}
- Then one line per bookmark you would recommend, best first: {"id": "<bookmark id>", "why": "<one short sentence, max 18 words, saying when to use it for this request>"}
Skip bookmarks that do not fit the request. Plain text inside the strings, no markdown.`;

export async function POST(req: Request) {
  const viewer = await getViewer();
  if (viewer.role !== "admin" && viewer.role !== "pro") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = explainBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request parameters" },
      { status: 400 }
    );
  }

  if (viewer.role === "pro" && viewer.userId) {
    const today = new Date().toISOString().slice(0, 10);
    const { ok } = await rateLimit(
      `explain:${viewer.userId}:${today}`,
      30,
      86_400
    );
    if (!ok) {
      return NextResponse.json(
        { error: "Daily explanation limit reached (30/day)" },
        { status: 429 }
      );
    }
  }

  const uniqueIds = Array.from(new Set(parsed.data.ids)).slice(0, 10);
  const items = await getBookmarksByIdsForExplain(viewer, uniqueIds);
  if (items.length === 0) {
    return NextResponse.json(
      { error: "No matching bookmarks found" },
      { status: 404 }
    );
  }

  const formattedBookmarks = items
    .map((item, idx) => {
      const cat = item.categoryBreadcrumb || "Uncategorised";
      const lines = [
        `${idx + 1}. id=${item.id} | ${item.title} | ${item.kindName} | ${cat}`,
      ];
      if (item.description?.trim()) {
        lines.push(`   ${item.description.trim()}`);
      }
      if (item.notes?.trim()) {
        lines.push(`   Notes: ${item.notes.trim()}`);
      }
      return lines.join("\n");
    })
    .join("\n");

  const userMessage = `Request: ${parsed.data.query}\n\nBookmarks:\n${formattedBookmarks}`;

  try {
    const stream = await streamExplanation(
      SYSTEM_INSTRUCTION,
      userMessage,
      req.signal
    );
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (err) {
    const status =
      err instanceof GeminiError && err.status && err.status >= 400
        ? 502
        : 500;
    const message =
      err instanceof GeminiError
        ? err.message
        : "Failed to generate explanation";
    return NextResponse.json({ error: message }, { status });
  }
}
