# devbin — Owner's Guide & Learning Tracker

A living reference for how **devbin** works under the hood and what each script/system does. Use the checkboxes below to track what you understand and note down things you want to explore later.

---

## 1. Embeddings & `bun run db:embed`

### What `bun run db:embed` does
Defined in `package.json` (`"db:embed": "bun scripts/embed-all.ts"`), it runs `scripts/embed-all.ts` to generate 768-dimensional vector embeddings for bookmarks so AI search can match by **meaning**, not just exact keywords.

Step by step:
1. **Safety guard:** Calls `assertNotLiveDb()` (`scripts/lib/guard.ts`) so it can never write to `LIVE_DATABASE_URL`—only your `rebuild` branch database (`DATABASE_URL`).
2. **Targets missing items:** Selects bookmarks where `embedding IS NULL` (pass `--all` to re-embed everything).
3. **Builds embedding text:** Uses `buildEmbeddingText()` (`src/lib/ai/embedding-text.ts`) to combine:
   - `title`
   - `description`
   - `Notes: ...`
   - `Category: Top / Child / Leaf`
   - `Kind: ...`
   - `Tags: tag1, tag2`
   - First 1,000 characters of `content` (for prompts / kinds with `hasContent = true`)
4. **Calls Gemini API:** Sends 5 requests at a time (with a 300ms pause between batches and automatic 429 retry-with-backoff) to `gemini-embedding-2` (`RETRIEVAL_DOCUMENT`, 768 dimensions) via `embed()` in `src/lib/ai/gemini.ts`, then L2-normalizes the vector.
5. **Saves to Postgres:** Stores the vector in `bookmarks.embedding` (`pgvector`) and sets `bookmarks.embedded_at`.

### How embeddings stay fresh automatically
- When you save, move, tag, or change the kind of a bookmark (`src/lib/actions/bookmarks.ts`), or rename/merge tags (`src/lib/actions/taxonomy.ts`), `after()` from `next/server` re-embeds the affected bookmarks in the background after the response is sent.

### Where embeddings are used in the app
- **Hybrid search (`src/lib/search.ts` & `/`):** Combines Postgres full-text search (`search_tsv`) and `pgvector` cosine distance (`embedding <=> query_vector`) using Reciprocal Rank Fusion (RRF). Falls back to keyword-only (`degraded: true`) if Gemini is unavailable. Query embeddings are cached in an in-memory LRU cache (200 entries).
- **Related bookmarks (`src/lib/queries/bookmarks.ts`):** The bookmark detail modal picks the 3 nearest neighbors by vector distance (falling back to same-category if needed).
- **Quick-add suggestions (`src/lib/actions/bookmarks.ts`):** After fetching URL metadata, embeds `title + description` and checks the 8 nearest bookmarks to suggest the top category (+ 2 "Also fits" alternatives) and tags appearing on ≥ 2 of those neighbors.

---

## 2. Thumbnails & `bun run db:thumbnails`

### Why `bun run db:thumbnails` exists
`next/image` in `next.config.ts` is configured with a single `remotePatterns` host (`res.cloudinary.com`). If a bookmark has no `imageUrl` yet, or has an `imageUrl` pointing to an external website (which could break, 404, or get blocked by `next/image`), cards would either show a fallback monogram or fail to load the image.

### What `bun run db:thumbnails` does
Defined in `package.json` (`"db:thumbnails": "bun scripts/backfill-thumbnails.ts"`), it runs `scripts/backfill-thumbnails.ts` in two passes:
1. **Safety guard:** Calls `assertNotLiveDb()` (`scripts/lib/guard.ts`) so it only writes to your `rebuild` branch database (`DATABASE_URL`).
2. **Pass 1 (Missing thumbnails):** Finds bookmarks that have a `url` but no `imageUrl` (`NULL` or empty string `""`). It fetches the page's `og:image` / `twitter:image` / favicon via `fetchUrlMetadata()` (`src/lib/metadata.ts`), uploads it to Cloudinary (`devbin/thumbnails`) via `uploadImageFromUrl()` (`src/lib/cloudinary.ts`), and saves the new `res.cloudinary.com` URL to `bookmarks.imageUrl`.
3. **Pass 2 (External thumbnails):** Finds bookmarks whose `imageUrl` is already set, but is **not** hosted on `https://res.cloudinary.com/...`. It re-uploads that image to Cloudinary (`devbin/thumbnails`) and updates `bookmarks.imageUrl` so every image in the app is served reliably from one domain.

---

## 3. Learning Tracker

### Concepts & Systems
- [ ] **Database & safety guard:** `DATABASE_URL` vs `LIVE_DATABASE_URL`, `assertNotLiveDb()` in `scripts/lib/guard.ts`
- [ ] **Embeddings (`bun run db:embed`):** `buildEmbeddingText`, `embed()` in `src/lib/ai/gemini.ts`, `pgvector` 768-dim vectors
- [ ] **Thumbnails (`bun run db:thumbnails`):** `fetchUrlMetadata()`, `uploadImageFromUrl()`, single `res.cloudinary.com` `remotePatterns`
- [ ] **Hybrid search:** Keyword (`search_tsv`) + Vector (`<=>`) + Reciprocal Rank Fusion (`src/lib/search.ts`)
- [ ] **Visibility rule:** Why all bookmark reads go through `src/lib/queries/*` (`public` vs `pro`)
- [ ] **Auth & admin guard:** `getViewer()` / `requireAdmin()` (`src/lib/viewer.ts`) and `src/proxy.ts`

### Questions to ask later
- _Add any questions or files you want explained here._
