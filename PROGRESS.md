# PROGRESS

Read this at the start of every session. Update it at the end of every phase, before committing, and include it in the phase commit.

## How to update
- Set the phase's row in the **Phase log**: status (`done` / `in progress` / `blocked`), commit hash, one-line note.
- Add a dated entry under **Session notes** (newest first) with 3–8 bullets covering:
  - what was built (main files)
  - any deviation from the plan and why
  - anything left unfinished
  - the owner commands that were run and their result
- Add new problems to **Known issues / to check**. Remove them once they're fixed.
- Keep it short. Don't paste code or long logs.

## Current state
- **Branch:** `rebuild`.
- **Next phase:** Complete (awaiting owner switch-over to production).
- **Branch database** (`DATABASE_URL`): migrated (2 migrations), pgvector enabled. Contents: 151 bookmarks, 29 categories, 9 kinds, 21 tags, 66 bookmark–tag links, 1 admin, 151 embeddings. Verified 2026-11-28.
- **Live database** (`LIVE_DATABASE_URL`): untouched; old schema, 155 bookmarks. Becomes obsolete at the Phase 13 switch-over.
- **Who runs database commands:** the owner only (see rule 9 in `phases/00-rules.md`).

## Phase log
| Phase | Part | Status | Commit | Note |
|---|---|---|---|---|
| 0 Setup & backup | A | done | `68c6c5d` | Plan, mockups and export committed; Neon `rebuild` branch in use. |
| 1 Schema & import | A | done | `8b2037b` | Counts match the plan (151 bookmarks). |
| 2 Shell & sidebar | A | done | `b14f644` | |
| 3 Sign-in | A | done | `fb92345` | `/login`, `src/proxy.ts`, sign-up disabled, auth rate limit. |
| 4 Library | B | done | `55ae94a` | `/library`, `/c/[...path]`, cards/list, detail modal, click counter, admin actions. |
| 5 Prompts | B | done | `25a013c` | `/prompts`, group tabs, fill-in-the-blanks drawer, `recordCopy` action. |
| 6 Quick-add | B | done | `f1bdaaa` | Quick-add/edit dialog (`N` shortcut), `TagPicker`, metadata fetcher, `saveBookmark`. |
| 7 Manage | B | done | `127b490` | `/manage` table, views, filters, inline category picker, bulk bar (`M`/`T` shortcuts). |
| 8 Taxonomy | B | done | `5e97dbd` | `/taxonomy` Categories tree (`@dnd-kit/sortable`) + inspector, Kinds table, Tags cleanup & merge. |
| — Owner review of Part B | — | done | — | Proceeded to Part C at owner's request. |
| 9 ⌘K palette | C | done | `8de1714` | `CommandPalette`, `GET /api/search?mode=quick`, `quickSearch` query, `?p=` prompt deep-link. |
| 10 Suggest a link | C | done | `5895645` | `/suggest` form with honeypot + IP rate limit, `/manage?view=suggestions` review queue, palette action. |
| 11 AI search & home | C | done | `31121be` | Gemini embeddings, `hybridSearch` (RRF + LRU cache), `/` home + AI search UI, vector Related & Quick-add suggestions; all 151 bookmarks embedded. |
| 12 AI explanation | C | done | `8a09246` | `POST /api/explain` SSE-to-text stream (`admin`/`pro`, 30/day pro rate limit), Appendix D JSONL prompt, progressive `devbin's take` card & `why` lines in `HomeSearch`, `localStorage` switch persistence. |
| 13 Polish & switch-over | C | done | `pending` | `scripts/backfill-thumbnails.ts` (5 uploaded, 0 external), empty/loading/error/not-found states, OG metadata, `README.md` & `CODEBASE.md` rewritten. |

## Session notes
### 2026-11-28: Phase 13 — Thumbnails, polish, docs and switch-over
- Created `scripts/backfill-thumbnails.ts` (`db:thumbnails` in `package.json`, guarded with `assertNotLiveDb()`) to backfill missing `og:image` thumbnails (including empty-string `imageUrl` rows) and migrate external URLs to Cloudinary (`devbin/thumbnails`); owner ran `bun run db:thumbnails` (Pass 1 uploaded 5, 1 had no `og:image`, 0 failed; Pass 2: 0 non-Cloudinary URLs).
- Refined empty states in `HomeSearch.tsx`, `LibraryView.tsx`, and `PromptsView.tsx`, and added `loading.tsx` skeletons for `/library`, `/c/[...path]`, `/prompts`, and `/manage` plus `not-found.tsx` and `error.tsx` inside `(site)`.
- Completed accessibility & metadata pass: fixed `Prompts` title duplication, added `openGraph` metadata to `/c/[...path]`, and verified `aria-label` coverage across icon-only controls.
- Replaced `README.md` and `CODEBASE.md` with documentation for the rebuilt **devbin** app, and added the `db:thumbnails` guide to `guide.md`.
- Updated Phase 12 commit hash in `PROGRESS.md` to `8a09246`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.

### 2026-11-28: Phase 12 — AI explanation (admin and Pro only)
- Added `streamExplanation` in `src/lib/ai/gemini.ts` (`POST ...:streamGenerateContent?alt=sse`, `temperature: 0.4`, `maxOutputTokens: 600`, abort-aware SSE-to-plain-text `ReadableStream`).
- Added visibility-aware `getBookmarksByIdsForExplain` in `src/lib/queries/bookmarks.ts` (includes both library and prompt bookmarks).
- Built `POST /api/explain` (`src/app/api/explain/route.ts`) with `zod` validation (max 10 ids), `admin`/`pro` gate (403 otherwise), `pro` daily rate limit (30/day via `explain:<userId>:<YYYY-MM-DD>`), and Appendix D JSON Lines prompt.
- Updated `src/components/search/HomeSearch.tsx` to persist the Explain switch in `localStorage` (`devbin:explain-enabled`), stream `/api/explain` for the top 8 results, show a shimmer while waiting, progressively render **devbin's take** and per-row `why` lines, and gracefully hide the card with an error message on failure.
- Updated Phase 11 commit hash in `PROGRESS.md` to `31121be`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.

### 2026-11-28: Phase 11 — Embeddings, hybrid search and the home page
- Built `src/lib/ai/gemini.ts` (`embed`, `GeminiError`, `getGeminiEmbedModel`, `getGeminiChatModel`) and `src/lib/ai/embedding-text.ts` (`buildEmbeddingText`, `reembedBookmarks`), and wired background `after()` re-embedding into `src/lib/actions/bookmarks.ts` and `src/lib/actions/taxonomy.ts`.
- Created `scripts/embed-all.ts` (`db:embed` in `package.json`) with `assertNotLiveDb()`, 5-per-batch processing, and 429 retry-with-backoff; owner ran `bun run db:embed` (101 embedded first run, remaining 50 completed second run).
- Built `src/lib/search.ts` (`hybridSearch` combining FTS + `pgvector` cosine distance via RRF, 200-entry LRU query cache, keyword-only fallback) and extended `GET /api/search` with `mode=hybrid` (30 req/min per IP).
- Built `/` home page (`src/app/(site)/page.tsx`, `src/lib/queries/home.ts`, `src/components/search/HomeSearch.tsx`) with hero, category scope dropdown, Explain switch (disabled for visitors), example chips, Recently added cards, Browse category cards, and search results.
- Updated `getRelatedBookmarks` in `src/lib/queries/bookmarks.ts` to use vector nearest neighbours with same-category fallback, and added vector-based category & tag suggestions to `fetchMetadataAction`, `QuickAddDialog.tsx`, and `TagPicker.tsx`.
- Added `guide.md` at owner's request.
- Updated Phase 10 commit hash in `PROGRESS.md` to `5895645`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.

### 2026-11-28: Phase 10 — Suggest a link
- Built `src/lib/actions/suggestions.ts` (`createSuggestion` with `website` honeypot, `zod` validation, 5/hr per-IP rate limit via `getClientIpHash()` + `rateLimit()`, duplicate bookmark URL check, and admin-only `approveSuggestion` / `rejectSuggestion`).
- Built `/suggest` (`src/app/(site)/suggest/page.tsx` and `src/components/suggest/SuggestForm.tsx`) inside the app shell with URL, Note (500 char max), Email, and hidden `website` honeypot.
- Updated `src/lib/queries/manage.ts`, `src/app/(site)/manage/page.tsx`, `src/components/admin/ManageView.tsx`, and built `src/components/admin/ManageSuggestions.tsx` for the **Suggestions** tab with pending count, Pending/All filter, Approve (prefills Quick-add URL & Notes and marks `approved` on save), and Reject.
- Extended `QuickAddProvider.tsx` and `QuickAddDialog.tsx` with `defaultUrl`, `defaultNotes`, and `onSaved` support, and added `"Suggest a link"` to `CommandPalette.tsx` actions.
- Updated Phase 9 commit hash in `PROGRESS.md` to `8de1714`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.

### 2026-11-28: Phase 9 — ⌘K command palette
- Built `src/lib/queries/search.ts` (`quickSearch` using `websearch_to_tsquery` on `search_tsv` + `ILIKE` title fallback, visibility filter, separating non-prompt bookmarks, library categories with visible subtree counts, and prompts).
- Built `src/app/api/search/route.ts` (`GET /api/search?q=&mode=quick`, 60 req/min IP rate limit).
- Built `src/components/search/CommandPalette.tsx` (`640px` `CommandDialog` at `96px` top offset, `⌘K`/`Ctrl+K` toggle, `150ms` debounced search, `localStorage` Recent bookmarks, `>` action mode, `Enter` open / `⌘Enter` open site + click beacon / `Tab` Ask AI).
- Wired palette triggers in `AppShell.tsx` (mobile search button + global provider) and `SidebarContent.tsx` (sidebar search button), and added `?p=` deep-link support in `src/app/(site)/prompts/page.tsx` and `PromptsView.tsx`.
- Updated Phase 8 commit hash in `PROGRESS.md` to `5e97dbd`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.

### 2026-11-28: Phase 8 — Taxonomy (admin)
- Installed `@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities`.
- Built `src/lib/queries/taxonomy.ts` (`getTaxonomyData` with direct/subtree category counts, kind item counts, tag usage + top-2 "Mostly in" root categories + duplicate/unused tag cleanup suggestions) and `src/lib/actions/taxonomy.ts` (`requireAdmin()` on all mutations: category CRUD, sibling `sortOrder` reorder, depth <= 3 & cycle guards, recursive descendant `path` updates, kind CRUD, tag rename/merge/delete-unused).
- Built `src/components/admin/CategoryTree.tsx`, `CategoryInspector.tsx`, `CategoryDialogs.tsx`, `KindsTab.tsx`, `TagsTab.tsx`, and `TaxonomyView.tsx`.
- Wired `src/app/(site)/taxonomy/page.tsx` (`requireAdmin()`).
- Updated Phase 7 commit hash in `PROGRESS.md` to `127b490`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.

### 2026-11-28: Phase 7 — Manage bookmarks (admin)
- Built `src/lib/queries/manage.ts` (`getManageData`) and added admin-only `addTags` and `setKind` actions to `src/lib/actions/bookmarks.ts` (sharing `attachTagsToBookmarks`).
- Built `src/components/admin/CategoryCommandPopover.tsx`, `ManageTable.tsx` (indeterminate header checkbox, Shift-click range selection, inline "Set category" picker, click title to edit, 50/page pagination), `ManageBulkBar.tsx` (Move to `M`, Add tags `T`, Set kind, Visibility, Delete confirmation), and `ManageView.tsx` (Export JSON, amber needs-attention banner, `?view=` tabs, text/kind/category/tag/visibility filters).
- Wired `src/app/(site)/manage/page.tsx` (`requireAdmin()`).
- Updated Phase 6 commit hash in `PROGRESS.md` to `f1bdaaa`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.

### 2026-11-28: Phase 6 — Quick-add / edit bookmark
- Built `src/lib/tags.ts` (`normaliseTag`), `src/lib/url-pattern.ts` (`detectKindFromUrl`, `extractDomain`), `src/lib/metadata.ts` (8s timeout HTML + GitHub topics + Hugging Face tags), and `src/lib/queries/quick-add.ts` (`getQuickAddData`).
- Added `fetchMetadataAction`, `getBookmarkForEditAction`, and `saveBookmark` (admin-only, zod-validated, Cloudinary `devbin/thumbnails` upload, tag upsert) to `src/lib/actions/bookmarks.ts`.
- Built `src/components/admin/TagPicker.tsx` (`cmdk` chips, Suggested/Recent/All tags, `Shift+Enter` create, `Backspace` remove), `QuickAddDialog.tsx` (`600px` dialog, duplicate URL warning, kind auto-detect, prompt content field, category `Command` popover, `⌘↵` save, Add another), and `QuickAddProvider.tsx` (`N` shortcut).
- Wired Quick-add/edit into `SiteLayout`, `AppShell`, `SidebarContent`, `LibraryView`, `BookmarkCard`, `PromptsView`, and `PromptDrawer`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.

### 2026-11-28: Phase 5 — Prompts page
- Built `src/lib/queries/prompts.ts` (`listPrompts` with visibility filter, `listPromptGroups` for top-level `prompts` categories), `src/lib/actions/prompts.ts` (`recordCopy` rate-limited per IP), and `src/lib/prompt-vars.ts` (`extractPromptVars`, `segmentPromptContent`, `substitutePromptContent`).
- Built `/prompts` (`src/app/(site)/prompts/page.tsx`) and `src/components/prompts/` (`PromptsView`, `PromptCard`, `PromptDrawer`) with group tabs, client-side search (`/` shortcut), Most used / Newest sort, quick copy, live fill-in-the-blanks preview with `⌘C` copy, `sessionStorage` persistence, and mobile bottom `Sheet`.
- Updated Phase 4 commit hash in `PROGRESS.md` to `55ae94a`.
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.
- Admin **New prompt** and **Edit** buttons show the Phase 6 placeholder toast until Quick-add is built in Phase 6.

### 2026-11-28: Phase 4 — Library and category pages
- Built `src/lib/queries/bookmarks.ts`, `src/lib/actions/bookmarks.ts` (`requireAdmin()` + zod + `revalidatePath`), `src/lib/rate-limit.ts`, `src/lib/format.ts`, and `POST /api/bookmarks/[id]/click`.
- Built `/library`, `/c/[...path]`, `LibraryView`, `BookmarkCard`, `BookmarkList`, `Thumbnail`, and `DetailModal` (with `?b=<id>` deep-link and `Esc`/`←`/`→`/`Enter` shortcuts).
- Verified `bun run lint`, `bunx tsc --noEmit`, and `bun run build` all pass cleanly.
- Checked `package.json` dependencies: `cn` is imported by `src/components/ui/*` and `src/lib/utils.ts`; `next-themes` is imported by `src/components/ui/sonner.tsx`; `@base-ui/react` is used by shadcn Base UI components; `shadcn` is unused at runtime.
- Manual check remaining for owner: set one bookmark to `pro` in Drizzle Studio and verify it is hidden when signed out and shows the Pro chip when signed in as admin.

### 2026-11-28: status check (by the planning assistant, not the build agent)
- Phases 0–3 are committed. The branch database matches the plan, and the live database is untouched.
- Phase 4 was started without a commit. These are untracked:
  - `src/app/(site)/library/`
  - `src/app/(site)/c/`
  - `src/app/api/bookmarks/`
  - `src/components/library/`
  - `src/lib/actions/`
  - `src/lib/format.ts`
  - `src/lib/queries/bookmarks.ts`
  - `src/lib/rate-limit.ts`

  **Next session:** read these files first, compare them with Phase 4 in `phases/part-b.md`, finish what's missing, then run the checks and commit. Don't start over.
- The plan was split into `phases/00-rules.md`, `part-a.md`, `part-b.md`, `part-c.md` and `appendix.md`; the old `phases.md` was removed. From now on the owner runs every database command.

## Known issues / to check
- `package.json` includes `shadcn` in `dependencies` (CLI only, unused at runtime). `cn`, `next-themes`, and `@base-ui/react` are actively imported by `src/components/ui/*` and `src/lib/utils.ts`.

## Owner-run database commands
| Date | Commands | Result |
|---|---|---|
| 2026-11-28 (approx.) | `db:reset`, `db:migrate`, `db:seed`, `db:import` (Phase 1) | Done; counts verified on 2026-11-28 (151 / 29 / 9 / 21). |
| 2026-11-28 | `bun run db:embed` (Phase 11) | Done; all 151 bookmarks embedded. |
| 2026-11-28 | `bun run db:thumbnails` (Phase 13) | Done; Pass 1 uploaded 5 (1 no `og:image`, 0 failed); Pass 2: 0 external URLs. |
