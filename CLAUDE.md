# devbin — instructions for coding agents

devbin (repo folder `synap-directory`, the old name) is the owner's curated library of developer tools, libraries, repos, Hugging Face models/spaces, articles and reusable prompts, with hybrid keyword + semantic search and an optional streamed AI explanation. Deployed on Vercel. Public overview and setup: `README.md`.

This file is read by both Claude Code and Gemini CLI (`.gemini/settings.json` points Gemini here).

---

## 1. Workflow

- **Claude** reviews code, makes mockups, and writes the **Current task** (section 7) — one phase, sized for one session.
- **Gemini CLI** implements the Current task: read all of it first, do it in order in one session, run the checks, commit once at the end.
- **The owner** runs every database command. Agents never run `db:*` write scripts or SQL that writes (read-only checks are fine); print them as 🧑 **OWNER STEP**s instead.
- Talk to the owner before making changes that weren't asked for. If something is unclear, stop and ask one short question.
- Keep docs to `CLAUDE.md` + `README.md`. Don't add new `.md` files; put decisions in section 6 and the task in section 7.

## 2. Hard rules

1. Use `bun` / `bunx` only.
2. Don't change the schema, auth, or the visibility rule unless the task says so.
3. **Visibility rule:** every bookmark read goes through `src/lib/queries/*` (and `src/lib/search.ts`), which filter `visibility = 'public'` unless `viewer.canSeePro` (`pro` or `admin`). Enforced on the server, including search and AI results — never only hidden in the UI. Visitors don't see `pro` bookmarks at all, not even as locked teasers.
4. **Admin mutations:** every mutating server action and admin API route calls `requireAdmin()` first. Public writes (`click`, `recordCopy`, `createSuggestion`) are IP rate-limited via `src/lib/rate-limit.ts`.
5. **DB safety:** every write script in `scripts/` calls `assertNotLiveDb()` (`scripts/lib/guard.ts`) so it can only write to `DATABASE_URL` (the `rebuild` Neon branch), never `LIVE_DATABASE_URL`.
6. **Kinds:** code never branches on a kind's `slug`. Behaviour comes from data: `hasContent` (prompt body editor), `urlPattern` (auto-select kind on paste), and URL domain for metadata enrichment (github.com, huggingface.co).
7. **No hex colours in components.** `src/app/globals.css` is the source of truth for every colour token. Only exception: the 8 saved category colours in `CategoryInspector.tsx`.
8. **Tags:** global, lowercase, singular, hyphenated (`open-source`).
9. Before claiming success: `bun run lint`, `bunx tsc --noEmit`, `bun run build`, and check by hand in `bun run dev`.

## 3. Stack

- Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS v4)
- shadcn/ui (Radix / Base UI), `cmdk`, `motion`, `sonner`, `lucide-react`, Geist / Geist Mono
- Neon Postgres + `pgvector` + Drizzle ORM (`drizzle-orm/neon-http`)
- `better-auth` (email + password, `admin` plugin; roles `user`, `pro`, `admin`). Only the seeded admin can sign in for now; no public sign-up link.
- Cloudinary (thumbnails), Gemini REST API: `gemini-embedding-2` (768-dim) and `gemini-3.5-flash-lite` (streamed explanation)

## 4. Architecture

```
src/
  app/
    (site)/                     # Routes inside the sidebar + panel shell
      layout.tsx                # AppShell + Sidebar + QuickAddProvider + CommandPalette
      (home)/page.tsx           # "/" Home + hybrid AI search (has its own loading.tsx)
      library/page.tsx          # "/library" All non-prompt bookmarks
      c/[...path]/page.tsx      # "/c/..." Category pages (up to 3 levels deep)
      prompts/page.tsx          # "/prompts" Reusable prompts with {{variable}} drawer
      suggest/page.tsx          # "/suggest" Public link suggestion form
      manage/page.tsx           # "/manage" Admin bookmark table, bulk actions, suggestions queue
      taxonomy/page.tsx         # "/taxonomy" Admin category tree, kinds, and tags editor
      loading.tsx / error.tsx / not-found.tsx
    login/page.tsx              # "/login" Sign-in page (no sidebar)
    api/
      auth/[...all]/route.ts    # better-auth handler
      bookmarks/[id]/click/     # Public click counter (IP rate-limited)
      search/route.ts           # GET ?mode=quick (⌘K) and ?mode=hybrid (home)
      explain/route.ts          # POST streamed Gemini explanation (admin & pro only)
  components/
    ui/                         # shadcn/ui primitives
    shell/                      # AppShell, SidebarContent, SidebarTree, DynamicIcon
    library/                    # LibraryView, BookmarkCard, BookmarkList, Thumbnail, DetailModal
    prompts/                    # PromptsView, PromptCard, PromptDrawer
    admin/                      # QuickAddDialog, TagPicker, ManageView/Table/BulkBar/Suggestions, TaxonomyEditor
    search/                     # HomeSearch, SearchResultCard, CommandPalette
    suggest/                    # SuggestForm
    auth/                       # LoginForm
  lib/
    viewer.ts                   # getViewer(), requireAdmin()
    queries/                    # ALL database reads (enforce visibility filter)
    actions/                    # ALL server actions ("use server", admin-gated except public counters/suggestions)
    ai/                         # gemini.ts (embed + streamExplanation), embedding-text.ts
    search.ts                   # hybridSearch (Postgres FTS + pgvector RRF + LRU cache)
    rate-limit.ts               # Postgres fixed-window rate limiter (hashed IPs)
    metadata.ts                 # URL metadata + GitHub topics + Hugging Face tags fetcher
    cloudinary.ts               # Cloudinary URL/buffer upload helpers
    tags.ts / url-pattern.ts / prompt-vars.ts / format.ts
  db/
    drizzle.ts                  # Neon HTTP Drizzle client
    schema/auth.ts              # better-auth tables (user, session, account, verification)
    schema/content.ts           # kinds, categories, bookmarks, tags, bookmark_tags, suggestions, rate_limits
  proxy.ts                      # Next.js 16 route protection for /manage and /taxonomy
scripts/                        # Guarded DB maintenance, seeding, embedding, thumbnail scripts
migration/                      # taxonomy.json + bookmark-map.json (old → new import; skip: true = not imported)
public/mockups/                 # home-idle.png, home-searching.png, home-results.png
docs/mockup-source/             # exact values: home-search.dc.html, palette.dc.html
```

### Data model
- **`kinds`**: Tool, Website, Library, Repo, Model, Space, Article, Video, Prompt (`name, slug, icon, sortOrder, hasContent, urlPattern?`). Managed in `/taxonomy`.
- **`categories`**: tree up to 3 deep (`parentId`, `path`, `depth`, `scope` = `library` | `prompts`, `icon`, `color`, `sortOrder`). Top-level categories are Design / Development / AI / Learn; prompt groups live in the `prompts` scope. Top-level gets a lucide icon + one of 8 muted colours; children inherit.
- **`bookmarks`**: `kindId`, optional `categoryId`, `visibility` (`public` | `pro`), `notes` ("when/why to use this" — important for AI search), `content` (prompts), `embedding` (`vector(768)`), `embeddedAt`, `search_tsv` (generated `tsvector`), `clickCount`, `pinnedAt` (admin-curated, visible to all), `imageUrl`.
- **`tags` / `bookmark_tags`**: global tags.
- **`suggestions`**: visitor URLs + optional note (`pending` | `approved` | `rejected`); approve pre-fills quick-add.
- **`rate_limits`**: fixed-window counters.

### Search & embeddings
- **Embedding text** (`buildEmbeddingText`, `src/lib/ai/embedding-text.ts`): title, description, `Notes:`, `Category: Top / Child / Leaf`, `Kind:`, `Tags:`, first 1,000 chars of `content`. Embedded with `RETRIEVAL_DOCUMENT`, 768 dims, L2-normalized.
- **Auto-refresh:** saving/moving/tagging/changing kind (`src/lib/actions/bookmarks.ts`) or renaming/merging tags (`src/lib/actions/taxonomy.ts`) re-embeds in the background via `after()` from `next/server`.
- **Hybrid search** (`src/lib/search.ts`): Postgres FTS (`search_tsv`) + pgvector cosine (`embedding <=> q`), merged with Reciprocal Rank Fusion. Keyword query starts with `.execute()` so it runs alongside the Gemini call (Drizzle queries are lazy). Falls back to keyword-only (`degraded: true`) if Gemini fails. Query embeddings cached in a 200-entry LRU.
- **Related bookmarks** (detail modal): 3 nearest neighbours, falling back to same category.
- **Quick-add suggestions:** embeds title + description, takes the 8 nearest bookmarks → top category (+2 "Also fits") and tags appearing on ≥ 2 neighbours.
- **AI explanation:** top results sent to `gemini-3.5-flash-lite`, streamed, rate-limited, admin/pro only. Everyone gets the free embedding search.

### Thumbnails
`next/image` allows only `res.cloudinary.com`. On save, the page's `og:image` / `twitter:image` / favicon is uploaded to Cloudinary (`devbin/thumbnails`); fallback is a sketch placeholder. `bun run db:thumbnails` backfills: pass 1 fills missing `imageUrl` (NULL or `""`), pass 2 re-uploads any non-Cloudinary `imageUrl`.

## 5. Design system

- **Dark by default**, cool "obsidian" blue-grey palette. Content panel `#16181B`, sidebar `#111316`, cards `#1c1f23`; text `#eef0f3` / `#aab0ba` / `#9298a3` / `#7f8692`. No warm greys. One restrained indigo accent, used only for AI and focus.
- Category colours (toned down): rose `#d993ad`, sky `#74bde0`, green `#72c59a`, amber `#d9b46a`, orange `#dba06c`, grey `#9298a3`.
- Subtle borders (white 6–8%), 12–16px card radius, generous spacing, calm hierarchy, small `motion` micro-interactions. Colours are CSS variables so light mode can be added later.
- **Card click** opens the website directly; a details icon on hover opens the detail modal (two columns: preview, description and notes on the left; title, "Open site", meta, tags and related on the right).
- **Library filters** are tag chips (pill, `rounded-full`, h-7); selected = `--text-1` fill with `--bg-app` text.
- **Home search UI:** on search the hero collapses, the bar glides up and widens to 1080px, a thin indigo line runs across it, skeleton cards shimmer (min 450ms so fast results don't flash). Results are a two-column grid of `SearchResultCard`s: 104×78 thumbnail, title, kind · domain, up to 3 lines of AI "why" (or description), category path. Easing `[0.2, 0.8, 0.2, 1]`, reduced-motion fallback. Home search runs client-side via `/api/search?mode=hybrid` and updates the URL with `history.pushState` (not `router.push`).
- Mockups: `public/mockups/`, sources in `docs/mockup-source/`. Design canvases (private claude.ai artifacts): "SynapDirectory Mockups" and https://claude.ai/artifact/BfKdjHMMF4TotTenUC8b2E.

## 6. Decisions & history

- Rebuilt from a prototype (phases 0–13) on a new branch + Neon DB branch so the live site kept working; old routes deleted with no redirects (no users). Background reasoning for the rebuild is in git history (`brainstorming.md` before its removal).
- Hosted embeddings, not a local model (cold starts on Vercel). pgvector on Neon, no separate vector DB.
- `6b6648e`: obsidian theme; instant Home navigation (`/` moved to `(site)/(home)/` with its own `loading.tsx` so it can be prefetched); client-side animated home search; parallel keyword query.
- Home search URL race fixed: the Back/Forward sync effect in `HomeSearch.tsx` reads the active search from `activeKeyRef`, not `activeQuery` state, because Next.js applies `history.pushState` to `useSearchParams()` inside a transition (it lags a render). Detail modal: 980px, two columns on md+ (left: preview, description, notes; right: title, actions, meta, tags, related) so it fits without scrolling; `flex flex-col` + `max-h` instead of the dialog's default `grid` (long nowrap "Related" text widened the grid column and the box scrolled sideways). Scrollable panels use `.custom-scrollbar` from `globals.css` (4px inset thumb; Firefox fallback via `@supports not selector(::-webkit-scrollbar)`).
- Library page: no big "Library" title/subtitle (`hideHeader`; the sidebar already names the page). The top bar shows a short `tagline` instead of the "Library" breadcrumb ("Every tool, repo, model and article worth keeping"; "Saved in the last 7 days" for Recently added). The Filter popover is replaced by a horizontally scrolling row of tag chips (`All` + every tag with count; selected chips go first, solid `--text-1`, with ×). Category pages share `LibraryView`, so they get the chips too but keep their heading + "Edit category".
- **Next (planned): Sidebar v2.** The mockup is artboard "Sidebar v2 — floating card (proposal)" (`project/SidebarV2.dc.html`) on the design canvas, next to the current "Sidebar (shared)". It was inspired by a macOS notes-app sidebar. Design changes only, with every current feature kept:
  - floating rounded card inset 8px on a darker app background;
  - "Your library · N bookmarks · N prompts · N new this week" summary with a small line sketch;
  - a full-width white "Add bookmark" primary button (admin), with ⌘K search below it;
  - grey nav icons with count chips; category icons stay coloured;
  - collapsible Categories / Pinned sections, with the 3-level tree and guide lines kept; pinned items show their domain;
  - a compact footer: avatar + name, and icon buttons for sign out / suggest a link.

  Not built yet; touches `SidebarContent.tsx`, `SidebarTree.tsx`, `AppShell.tsx`, and possibly new tokens in `globals.css`.
- **Later (original phase 5):** light mode (dark/light/system switch), public sign-up, Pro price and payment provider.

### Open owner steps (agents: print, never run)
🧑 **OWNER STEP 1:** in the Neon SQL editor, against the database the deployed site uses, so stored category colours match the obsidian palette:

```sql
UPDATE categories SET color = '#d993ad' WHERE lower(color) = '#e58fb0';
UPDATE categories SET color = '#74bde0' WHERE lower(color) = '#6cc0e5';
UPDATE categories SET color = '#72c59a' WHERE lower(color) = '#6fcf9a';
UPDATE categories SET color = '#d9b46a' WHERE lower(color) = '#e5b85a';
UPDATE categories SET color = '#dba06c' WHERE lower(color) = '#e9a15f';
UPDATE categories SET color = '#9298a3' WHERE lower(color) = '#9a9aa3';
```

🧑 **OWNER STEP 2:** Vercel → Project → Settings → Functions → Region: make sure it matches (or is next to) the Neon database region.

---

## 7. Current task

None. Claude writes the next one here (likely Sidebar v2, see section 6). Before starting, confirm by hand in `bun run dev` that the home search, detail modal and library tag chips from the last session work. Lint, `tsc` and build passed, but they weren't checked in the browser.
