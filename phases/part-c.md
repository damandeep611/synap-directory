# Part C — Search and finish (Phases 9–13)

> Before starting a phase: read `phases/00-rules.md` and `PROGRESS.md`, then **only your phase** below. "Appendix X" means the section in `phases/appendix.md`. Design tokens and the folder structure are in `phases/00-rules.md`.

Starts only after the owner has reviewed Part B.

---

## Phase 9 — ⌘K command palette

**Mockup:** `public/mockups/command-palette.png`, source `Palette.dc.html`.

1. Opens with `⌘K` / `Ctrl+K` anywhere, the sidebar search button and the mobile search icon. shadcn `CommandDialog`, 640px, top offset 96px.
2. Input placeholder "Search bookmarks, categories, prompts… or type > for actions".
3. Empty input: **Recent** (last 5 bookmarks the user opened from the palette, stored in `localStorage`) and **Actions**.
4. Typing (debounce 150ms) calls `GET /api/search?q=&mode=quick` → `{ bookmarks: [...5], categories: [...], prompts: [...] }` using Postgres full-text search (`websearch_to_tsquery`) on `search_tsv` plus an `ILIKE '%q%'` fallback on title, always applying the visibility filter. Groups: **Bookmarks** (category-coloured icon tile, title with the matched part bold, `Kind · Category path`), **Categories** (folder icon, `Parent · N bookmarks`), **Prompts**, and always last **Ask AI**: `Find tools for "<query>"` with a `tab` kbd.
5. `>` prefix: actions only. Actions: Add bookmark (`N`, admin), New category (admin), Manage bookmarks (admin), Open taxonomy (admin), Go to Prompts, Sign in / Sign out.
6. Keys: `↑/↓` navigate, `Enter` opens (bookmark → detail modal `?b=`; category → its page; prompt → prompts page with the drawer open), `⌘Enter` opens the bookmark's site, `Tab` → `/?q=<query>` (home AI search). Footer shows these hints like the mockup.
7. Rate limit `/api/search`: 60 requests/min per IP.

**Done when**
- [ ] Typing "auth" shows grouped results with highlighted matches in < 300ms locally.
- [ ] Visitors never get `pro` bookmarks or admin actions.
- [ ] All keyboard paths work.

**Commit:** `feat(search): command palette`

---

## Phase 10 — Suggest a link

1. `/suggest` page (inside the shell): heading "Suggest a link", text "Know a tool, library or resource that belongs here? Send it in.", fields URL (required, must be http/https), Note (optional, max 500 chars), Email (optional, "only used to tell you if it's added"), and a hidden honeypot input named `website` (visually hidden, `tabIndex={-1}`, `autoComplete="off"`). Submit → server action `createSuggestion` (no auth): if the honeypot is filled, pretend success and do nothing; rate limit 5 per hour per IP (hash of IP + `BETTER_AUTH_SECRET`, stored as `ipHash`); if the URL is already a bookmark, reply "Already in devbin — thanks!"; else insert `pending`. Show a success state.
2. Manage page: show the **Suggestions** tab with the pending count. Each row: URL (link), note, email, date, **Approve** (opens quick-add prefilled with the URL and the note as Notes; after a successful save mark the suggestion `approved`) and **Reject** (mark `rejected`). Filter: Pending (default) / All.
3. Sidebar visitor card has the "Suggest a link" link (Phase 2); also add it to the palette actions.

**Done when**
- [ ] A visitor can submit; spam via the honeypot is silently dropped; the 6th submission in an hour is refused with a friendly message.
- [ ] Approving creates the bookmark and marks the suggestion approved.

**Commit:** `feat: suggest a link with admin review queue`

---

## Phase 11 — Embeddings, hybrid search and the home page

**Mockup:** `public/mockups/home.png`, source `Main.dc.html`.

### 11.1 Gemini client (`src/lib/ai/gemini.ts`)
Use plain `fetch` to the REST API (no SDK). Read the model names from `GEMINI_EMBED_MODEL` (default `gemini-embedding-2`) and `GEMINI_CHAT_MODEL` (default `gemini-3.5-flash-lite`). Both were tested with the owner's key on 2026-11-28: the embedding model returns 768 values with `outputDimensionality: 768` and `taskType`, and the chat model answers in about 1.3s. Do not change these defaults unless a request fails; if one fails, stop and tell the owner.
```ts
// POST https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent
// headers: { "x-goog-api-key": GEMINI_API_KEY, "content-type": "application/json" }
// body: { content: { parts: [{ text }] }, taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY", outputDimensionality: 768 }
// response: { embedding: { values: number[] } }  → L2-normalise the vector before storing/querying.
export async function embed(text: string, taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"): Promise<number[]>
```
Timeout 10s. On error throw a typed `GeminiError`; callers decide how to fall back.

### 11.2 What gets embedded (`src/lib/ai/embedding-text.ts`)
```
{title}
{description}
Notes: {notes}
Category: {top} / {child} / {leaf}
Kind: {kind name}
Tags: {tag1}, {tag2}
```
(Skip empty lines. For prompts, append the first 1,000 characters of `content`.) Store the result in `bookmarks.embedding` and set `embeddedAt`.

### 11.3 Keep embeddings fresh
- `saveBookmark`, `moveBookmarks`, `addTags`, `setKind` and tag rename/merge re-embed the affected bookmarks after saving. Do it after the response is sent (`after()` from `next/server`); failures only log.
- `scripts/embed-all.ts` (guarded): embeds every bookmark where `embedding IS NULL` or `--all` flag; 5 requests at a time with a 300ms pause between batches; prints progress. Add `"db:embed": "bun scripts/embed-all.ts"`. **🧑 OWNER STEP:** ask the owner to run `bun run db:embed` and paste the output; it must end with every bookmark embedded.

### 11.4 Hybrid search (`src/lib/search.ts`)
`hybridSearch(viewer, query, { limit = 10 })`:
1. Keyword list: top 30 by `ts_rank(search_tsv, websearch_to_tsquery('english', q))` where it matches.
2. Vector list: embed the query (`RETRIEVAL_QUERY`), top 30 by `embedding <=> $vec` (cosine distance) where embedding is not null.
3. Both lists apply the visibility filter and exclude nothing else (prompts included).
4. Merge with Reciprocal Rank Fusion: `score = Σ 1 / (60 + rank)` over the lists a bookmark appears in. Return the top `limit` with title, url, domain, kind, category path, description, notes, tags.
5. If embedding the query fails (quota, network), return keyword-only results and `degraded: true`.
6. Cache query embeddings in memory (LRU of 200 entries, key = lower-cased trimmed query) to save API calls.
Rate limit: 30 searches/min per IP.

### 11.5 Home page `/`
Match `Main.dc.html` (it is the first, approved home design):
- Top-right: "152 bookmarks · 38 tags" (real counts) and admin **Add**.
- Hero: indigo pill "✦ AI search across your library", H1 "What are you building?" (40px), subtitle.
- Search form (`?q=` in the URL, submitted with Enter): input, "All categories" scope dropdown (top-level library categories; adds `&scope=<slug>`), **Explain with AI** switch with a "PRO" chip, `↵ to search` hint, indigo round submit button. For visitors the switch is off and disabled with tooltip "Sign in to get an explanation".
- Example query chips (4, with category-coloured icons): "Design inspiration for a SaaS dashboard", "Auth for a Next.js app", "Small embedding models I can self-host", "Animation libraries for React". Clicking one runs the search.
- No query: **Recently added** (4 cards with thumbnails, like the library cards but 128px thumbnails) and **Browse** (top-level category cards: icon tile in the category colour on a 12% tint, count, child names).
- With a query: "{n} matches · keyword + semantic" (or "keyword only" when degraded) and Clear; the **Synap's take** card is renamed **devbin's take** and is filled by Phase 12 (render nothing until then); result rows: letter tile, title, `Kind · domain`, the "why" line (Phase 12; hidden until then), category path with its coloured icon. Clicking a row opens the site; the row also has the details icon on hover.

### 11.6 Use embeddings elsewhere
- Detail modal **Related**: 3 nearest neighbours by vector (same visibility rules), falling back to same-category.
- Quick-add suggestions: after metadata is fetched, embed `title + description` (`RETRIEVAL_QUERY`), take the 8 nearest bookmarks: suggested category = most common category among them (show the top 1 as the preselected value with a "Suggested" hint and the next 2 as "Also fits" links); suggested tags = tags appearing on ≥ 2 of them (shown in the TagPicker's "From similar bookmarks" section).

**Done when**
- [ ] All bookmarks have embeddings on the branch DB.
- [ ] Searching "design inspiration for my SaaS dashboard" returns inspiration sites even though no title contains those words; searching "drizzle" puts Drizzle first.
- [ ] With an invalid `GEMINI_API_KEY`, search still works (keyword only) and shows "keyword only".
- [ ] Quick-add suggests a sensible category and tags for a new GitHub repo URL.

**Commit:** `feat(ai): embeddings, hybrid search and home page`

---

## Phase 12 — AI explanation (admin and Pro only)

1. `POST /api/explain` body `{ query: string, ids: string[] }` (max 10 ids). Steps: `getViewer()`; if role is not `admin` or `pro` → 403. Rate limit: admin unlimited; pro 30 per day per user (key `explain:<userId>:<YYYY-MM-DD>`). Load the bookmarks by id **through the visibility-aware query helper**. Build the prompt from **Appendix D**. Stream the answer from `GEMINI_CHAT_MODEL`:
   `POST .../models/${model}:streamGenerateContent?alt=sse` with `{ systemInstruction, contents, generationConfig: { temperature: 0.4, maxOutputTokens: 600 } }`. Parse the SSE `data:` lines and forward only the text as a plain-text streaming `Response` (`ReadableStream`).
2. The model returns JSON lines (see Appendix D): first a `summary` line, then one `why` line per bookmark id. The client parses line by line as it streams and fills the **devbin's take** card and each result row's "why" text progressively.
3. Home page: when the Explain switch is on and the viewer is allowed, call `/api/explain` with the query and the top 8 result ids after the results render. Show a subtle shimmer while waiting. If it fails, hide the card and show a small "Couldn't generate an explanation" text — results stay usable.
4. Remember the switch state in `localStorage`.

**Done when**
- [ ] Signed in as admin, a search streams a 2–4 sentence summary that names the bookmarks, and each row gets a "why" line.
- [ ] Signed out, `/api/explain` returns 403 and the switch is disabled.
- [ ] The explanation never mentions bookmarks that weren't in the results.

**Commit:** `feat(ai): streamed explanation for admin and pro`

---

## Phase 13 — Thumbnails, polish, docs and switch-over

1. `scripts/backfill-thumbnails.ts` (guarded): for bookmarks with a URL and no `imageUrl`, fetch metadata, upload og:image to Cloudinary, save. Then for bookmarks whose `imageUrl` is not on `res.cloudinary.com`, re-upload to Cloudinary (so `next/image` works with one remote pattern). Add `"db:thumbnails": "bun scripts/backfill-thumbnails.ts"`. **🧑 OWNER STEP:** ask the owner to run `bun run db:thumbnails` and paste the output.
2. Empty states for: empty category, no search results ("No matches. Try fewer words, or ask AI."), no prompts in a group, empty manage views.
3. Loading states: `loading.tsx` skeletons for library, category, prompts, manage (use the card placeholder shapes).
4. `not-found.tsx` and `error.tsx` inside the shell, in the same style.
5. Accessibility pass: every icon-only button has `aria-label`; focus rings visible; dialogs trap focus; colour contrast of small text never below `--text-4` on `--bg-panel`.
6. Metadata: per-page `<title>` ("Inspiration · devbin"), description, and Open Graph tags for category pages.
7. Replace `README.md` with: what devbin is, stack, setup (`bun install`, env vars from `example.env`, `bun run db:migrate`, `bun run db:seed`, `bun run dev`), scripts list, link to `phases/`, `PROGRESS.md` and `brainstorming.md`. Replace `CODEBASE.md` with a short description of the NEW structure (folders, data model, where queries/actions live, the visibility rule).
8. Final check on the branch DB: run every "Done when" list again quickly.
9. **🧑 OWNER STEP — switch-over** (tell the owner):
   > 1. In Neon, make the `rebuild` branch the production branch (Branches → `rebuild` → **Set as default**), or copy its connection string.
   > 2. In Vercel → Project → Settings → Environment Variables: set `DATABASE_URL` to the `rebuild` branch connection string, add `GEMINI_API_KEY`, `GEMINI_EMBED_MODEL`, `GEMINI_CHAT_MODEL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`; check `BETTER_AUTH_URL` is the production URL.
   > 3. Merge the `rebuild` branch into `main` (open a PR or `git checkout main && git merge rebuild && git push`).
   > 4. After the deploy, sign in at `/login` and check the library. Keep the old Neon branch for a week, then delete it.

**Done when**
- [ ] No bookmark shows a broken image.
- [ ] README and CODEBASE.md describe the new app.
- [ ] The owner has completed the switch-over.

**Commit:** `chore: thumbnails backfill, polish and docs`

---
