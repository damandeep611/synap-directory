# devbin — implementation phases

This file is the build plan for rebuilding this repo (previously "SynapDirectory") into **devbin**: a curated library of developer tools, libraries, repos, models, articles and prompts, with AI search.

Every product and design decision has already been made. If something seems to need a decision that this file does not cover, **stop and ask the owner**. Do not invent features.

---

## How to work through this file (read first)

1. Work **one phase at a time, in order**. Do not start a phase until the previous one is committed.
2. At the start of a phase, read: the phase section, the mockup images it lists (`public/mockups/*.png`), and the matching source in `docs/mockup-source/` for exact sizes and colours.
3. Do every numbered step. Do not skip steps or merge phases.
4. At the end of every phase, run **all** of these and fix every error before committing:
   ```bash
   bun run lint
   bunx tsc --noEmit
   bun run build
   ```
5. Then go through the phase's **Done when** checklist. Every item must be true.
6. Commit on branch `rebuild` with the commit message given in the phase. One commit per phase (extra fix-up commits are fine).
7. Steps marked **🧑 OWNER STEP** must be done by the human owner. Stop, tell the owner exactly what to do (copy the text), and wait for confirmation.
8. **Never** run any script, migration or SQL that writes to the database when `DATABASE_URL` equals `LIVE_DATABASE_URL`. All write scripts call `assertNotLiveDb()` (Phase 1). Never remove that guard.
9. **Never** commit `.env`. Never print secrets in logs.
10. Use `bun` for everything (`bun add`, `bunx`, `bun run`). Do not use npm, yarn or pnpm.
11. Next.js 16 notes: route `params` and `searchParams` are **Promises** (`const { slug } = await params`). The file that used to be `middleware.ts` is called `proxy.ts` in Next 16. If unsure about a Next 16 API, read the docs in `node_modules/next/dist/docs/` or https://nextjs.org/docs before writing code.
12. Security rule for every phase: **every server action or API route that changes data must call `requireAdmin()` first**, and every query that reads bookmarks must go through the query helpers that apply the visibility filter (Phase 3). The UI hiding a button is never enough.

---

## Project facts

- **Stack (keep):** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Drizzle ORM + Neon Postgres (`drizzle-orm/neon-http`), better-auth (email + password, `admin` plugin with roles), Cloudinary, zod.
- **Add:** shadcn/ui (Radix), `cmdk`, `motion` (replaces `framer-motion`), `sonner` (replaces `react-hot-toast`), `geist` font, `@dnd-kit/core` + `@dnd-kit/sortable` (Phase 8), pgvector (Postgres extension).
- **Remove:** `d3-force`, `@types/d3-force`, `react-force-graph-2d`, `framer-motion`, `react-hot-toast`, `cheerio` only if no longer used (the metadata scraper may keep using it; keep it if so).
- **App name:** `devbin` (lowercase everywhere in the UI: sidebar, `<title>`, sign-in page).
- **Theme:** dark only for now. All colours are CSS variables so light mode can be added later.
- **Environment variables** (see `example.env`): `DATABASE_URL`, `LIVE_DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `GEMINI_API_KEY`, `GEMINI_EMBED_MODEL`, `GEMINI_CHAT_MODEL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

### Reference material in the repo

| Path | What it is |
|---|---|
| `public/mockups/*.png` | Approved screen designs. Match them closely. |
| `docs/mockup-source/*.dc.html` | Source of the mockups. Read exact CSS values here (see its README). |
| `migration/export.json` | Backup of all 155 old bookmarks (already exported, read-only). |
| `migration/taxonomy.json` | The new category tree, kinds and prompt groups. Source of truth for seeding. |
| `migration/bookmark-map.json` | For every old bookmark: new category path, kind, cleaned tags, visibility, `duplicateOf`, `skip`. |
| `brainstorming.md` | Background and decisions. Read the "Decisions" section once. |
| `CODEBASE.md` | Description of the OLD code. Useful only to find what to delete. |
| `auth.md` | better-auth rules and common errors. Read before Phase 1 (seed) and Phase 3 (sign-in). |

### Glossary

- **Bookmark:** one saved item. Has a `kind`, optional `category`, tags, visibility.
- **Kind:** what a thing is (Tool, Website, Library, Repo, Model, Space, Article, Video, Prompt). Stored in table `kinds`, editable by the admin. Code must **never** branch on a kind's slug; use the `hasContent` and `urlPattern` columns instead.
- **Category:** where a thing lives for browsing. A tree, max **3 levels** deep (e.g. Design › Inspiration › Portfolios). `scope` is `library` (sidebar tree) or `prompts` (prompt groups on the Prompts page).
- **Tag:** global label, lowercase, singular, hyphenated (`open-source`).
- **Visibility:** `public` (everyone) or `pro` (admin and paid users only).
- **Viewer:** the current visitor: role `visitor` (not signed in), `user`, `pro` or `admin`. `canSeePro` is true for `pro` and `admin`.

---

## Design tokens (use these exact values)

Put these in `src/app/globals.css`. Use them through Tailwind (`bg-[var(--bg-panel)]` or theme names defined with `@theme`) — never hard-code hex values in components.

```css
:root {
  /* surfaces */
  --bg-app: #141416;        /* page + sidebar background */
  --bg-panel: #1a1a1d;      /* main content panel */
  --bg-card: #202023;       /* cards, inputs on panel */
  --bg-raised: #222225;     /* thumbnails, popovers */
  --bg-hover: #26262a;      /* hover / active row */
  --bg-chip: #2a2a2e;       /* chips, kbd, avatar tiles */
  --bg-inset: #18181b;      /* code blocks, prompt previews */
  --bg-dialog: #1f1f22;     /* modals, drawers */
  --border: rgba(255,255,255,0.07);
  --border-strong: rgba(255,255,255,0.12);
  /* text */
  --text-1: #f2f2f3;        /* primary */
  --text-2: #b0b0b8;        /* secondary */
  --text-3: #9a9aa3;        /* tertiary / labels */
  --text-4: #85858e;        /* muted (min. for small text) */
  /* accents */
  --accent: #8b8cf8;        /* AI + focus ONLY */
  --accent-text: #c4c4f9;
  --accent-soft: rgba(139,140,248,0.12);
  --warn: #e9b35f;          /* "needs attention" */
  --danger: #f19a9a;
  --success: #6fcf9a;
  /* category colours (top-level categories pick one) */
  --cat-rose: #e58fb0; --cat-sky: #6cc0e5; --cat-green: #6fcf9a; --cat-amber: #e5b85a;
  --cat-violet: #a99cf3; --cat-orange: #e9a15f; --cat-blue: #7fa6f5; --cat-gray: #9a9aa3;
  /* radius */
  --r-control: 8px; --r-card: 12px; --r-panel: 14px; --r-dialog: 16px;
}
```

- **Font:** Geist (UI) and Geist Mono (counts, kbd, code), via the `geist` package (`import { GeistSans } from "geist/font/sans"`). Base size 14px; use `font-variant-numeric: tabular-nums` on the body.
- **Sizes used in mockups:** text 12 / 12.5 / 13 / 13.5 / 14 / 15 / 24 (page titles) / 40 (home hero); control heights 28 / 30 / 32 / 34 / 36px.
- **Primary button:** background `--text-1`, text `--bg-app`, height 30–34px, radius 8–9px, weight 500. There is no indigo primary button; indigo (`--accent`) is only for AI features and focus rings.
- **Focus ring:** `border-color: rgba(139,140,248,0.55); box-shadow: 0 0 0 3px rgba(139,140,248,0.12)`.
- **Motion:** 140–200ms, `cubic-bezier(.2,.8,.2,1)`. Cards lift `translateY(-2px)` on hover. Respect `prefers-reduced-motion` (disable transforms).
- **Icons:** `lucide-react`, stroke width 1.8, 14–17px.
- Map shadcn's variables (`--background`, `--foreground`, `--popover`, `--border`, `--ring`, `--muted` …) to the tokens above so shadcn components match.

---

## Target folder structure

```
src/
  app/
    (site)/                     # everything with the sidebar layout
      layout.tsx                # app shell: sidebar + panel
      page.tsx                  # "/" home + AI search (Phase 11)
      library/page.tsx          # "/library" all bookmarks
      c/[...path]/page.tsx      # "/c/design/inspiration" category pages
      prompts/page.tsx          # "/prompts"
      suggest/page.tsx          # "/suggest"
      manage/page.tsx           # "/manage" (admin)
      taxonomy/page.tsx         # "/taxonomy" (admin)
    login/page.tsx              # "/login" (no sidebar)
    api/
      auth/[...all]/route.ts    # better-auth (keep)
      bookmarks/[id]/click/route.ts
      search/route.ts           # palette + home search (Phase 9/11)
      explain/route.ts          # streamed AI explanation (Phase 12)
    layout.tsx                  # html/body, fonts, Toaster
    globals.css
  proxy.ts                      # protects /manage and /taxonomy
  components/
    ui/                         # shadcn components (generated)
    shell/                      # Sidebar, SidebarTree, MobileDrawer, Panel, TopBar
    library/                    # BookmarkCard, BookmarkGrid, BookmarkList, Thumbnail, DetailModal, Filters
    prompts/                    # PromptCard, PromptDrawer
    admin/                      # QuickAdd, TagPicker, ManageTable, BulkBar, TaxonomyEditor…
    search/                     # HomeSearch, AnswerCard, CommandPalette
  lib/
    viewer.ts                   # getViewer(), requireAdmin()
    queries/                    # ALL database reads (apply visibility here)
    actions/                    # ALL server actions ("use server")
    ai/gemini.ts                # embed(), streamExplanation()
    ai/embedding-text.ts
    search.ts                   # hybrid search
    rate-limit.ts
    metadata.ts                 # URL metadata fetcher (moved from old actions/bookmarks.ts)
    tags.ts                     # normaliseTag()
    url-pattern.ts              # kind auto-detect
  db/
    drizzle.ts                  # keep
    schema/auth.ts              # keep as is
    schema/content.ts           # REPLACED in Phase 1
    schema/index.ts
  utils/auth.ts, utils/auth-client.ts   # keep
scripts/
  lib/guard.ts                  # assertNotLiveDb()
  export-old.ts                 # already exists (Phase 0)
  reset-db.ts                   # Phase 1
  seed-taxonomy.ts              # Phase 1
  import-bookmarks.ts           # Phase 1
  seed-admin.ts                 # keep, add guard
  embed-all.ts                  # Phase 11
  backfill-thumbnails.ts        # Phase 13
```

---

## Phase 0 — Branches, database branch and backup

**Goal:** work safely on a copy of the database, with a backup of the old data.

1. Create the git branch: `git checkout -b rebuild`.
2. Commit the planning files that are already in the working tree: `phases.md`, `GEMINI.md`, `brainstorming.md`, `CODEBASE.md`, `example.env`, `docs/`, `migration/`, `public/mockups/`, `scripts/export-old.ts`. Also commit the deletions of old images in `public/` that git shows as deleted.
3. **🧑 OWNER STEP** — tell the owner:
   > In the Neon console, open the project → **Branches** → **Create branch**. Name it `rebuild`, parent `main` (or whatever the production branch is called), include data. Copy the new branch's **pooled connection string**. In `.env`: set `LIVE_DATABASE_URL` to the **current** `DATABASE_URL` value, then set `DATABASE_URL` to the **new branch** connection string. Also add `GEMINI_EMBED_MODEL` and `GEMINI_CHAT_MODEL` from `example.env`. Reply "done" when finished.
4. After the owner confirms, check without printing secrets: `DATABASE_URL` and `LIVE_DATABASE_URL` are both set and **different**. If not, stop and ask again.
5. Verify the backup exists and is complete: `migration/export.json` has `counts.bookmarks === 155`. (It was already exported from the old schema. If it is missing, run `bun scripts/export-old.ts` — it only reads.)

**Done when**
- [ ] Branch `rebuild` exists and the planning files are committed.
- [ ] `.env` has different `DATABASE_URL` (branch) and `LIVE_DATABASE_URL` (live).
- [ ] `migration/export.json` contains 155 bookmarks.

**Commit:** `chore: add rebuild plan, mockups and old-data export`

---

## Phase 1 — New schema, migrations, seed and import

**Goal:** the branch database has the new schema, the taxonomy, the admin user and all imported bookmarks.

### 1.1 Safety guard
Create `scripts/lib/guard.ts`:
```ts
export function assertNotLiveDb() {
  const db = process.env.DATABASE_URL;
  const live = process.env.LIVE_DATABASE_URL;
  if (!db) throw new Error("DATABASE_URL is not set");
  if (!live) throw new Error("LIVE_DATABASE_URL is not set. Refusing to write. See phases.md Phase 0.");
  if (db === live) throw new Error("DATABASE_URL points at the LIVE database. Refusing to write.");
}
```
Every script in `scripts/` that writes must `import { config } from "dotenv"; config({ path: ".env" });` and then call `assertNotLiveDb()` before connecting. Add the guard to the existing `scripts/seed-admin.ts` and `scripts/delete-admin.ts`. Delete `scripts/seed-categories.ts` (stale).

### 1.2 Reset the branch database
The new schema is very different, so we start from an empty database (the old data is safe in `migration/export.json` and on the live branch).

Create `scripts/reset-db.ts` that (after `assertNotLiveDb()`) runs, using `neon()` from `@neondatabase/serverless`:
```sql
DROP SCHEMA IF EXISTS drizzle CASCADE;
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO public;
```
Add `package.json` scripts:
```json
"db:reset": "bun scripts/reset-db.ts",
"db:generate": "drizzle-kit generate",
"db:migrate": "bun scripts/migrate.ts",
"db:seed": "bun scripts/seed-taxonomy.ts && bun scripts/seed-admin.ts",
"db:import": "bun scripts/import-bookmarks.ts",
"db:studio": "drizzle-kit studio"
```
Create `scripts/migrate.ts`: load dotenv, `assertNotLiveDb()`, then run `migrate(db, { migrationsFolder: "migrations" })` from `drizzle-orm/neon-http/migrator`.

### 1.3 New schema
1. Delete the whole `migrations/` folder (old migrations no longer apply).
2. Replace `src/db/schema/content.ts` with the code in **Appendix A**. Keep `src/db/schema/auth.ts` unchanged. `src/db/schema/index.ts` exports both.
3. Generate a custom migration that enables pgvector **first**:
   `bunx drizzle-kit generate --custom --name enable_pgvector` → open the created SQL file and put exactly:
   `CREATE EXTENSION IF NOT EXISTS vector;`
4. Generate the schema migration: `bunx drizzle-kit generate --name init`. Open the SQL and check it creates: `user`, `session`, `account`, `verification`, `kinds`, `categories`, `tags`, `bookmarks`, `bookmark_tags`, `suggestions`, `rate_limits`, the enums, the HNSW index and the GIN index.
5. Run `bun run db:reset` then `bun run db:migrate`.

### 1.4 Seed taxonomy and admin
Create `scripts/seed-taxonomy.ts` (guarded). It reads `migration/taxonomy.json` and upserts (by `slug` for kinds, by `scope + path` for categories):
- **kinds:** each entry → `kinds` row (`name, slug, icon, hasContent, urlPattern, sortOrder` = array index).
- **categories:** walk the tree. For each node: `path` = parent path + `/` + slug (top level: just slug). `parentId` = parent's id. `icon` and `color` only on top-level nodes (children store `null`; they inherit at render time). `sortOrder` = index among siblings. `scope` = node scope, or the top-level ancestor's scope.

Then run `bun run db:seed` (taxonomy + `seed-admin.ts`, which creates the admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` with role `admin`).

### 1.5 Import bookmarks
Create `scripts/import-bookmarks.ts` (guarded) following **Appendix B** exactly. Run `bun run db:import`. It must be **idempotent**: running it twice does not create duplicates (upsert on `legacyId`).

### 1.6 Verify
Create `scripts/verify-import.ts` (read-only) that prints and checks:
- bookmarks count = **151** (155 exported − 2 with `skip: true` − 2 with `duplicateOf` set; see Appendix B rule 1).
- every bookmark has a kind; prompts (kind `hasContent`) have `content`.
- every non-null `categoryId` points to a category whose `scope` matches (prompts → `prompts` scope, others → `library`).
- counts per top-level category: Design 85, Development 10, AI 14, Learn 38, prompt groups 4 in total.
- 21 tags.

**Done when**
- [ ] `bun run db:reset && bun run db:migrate && bun run db:seed && bun run db:import` works on the branch DB from scratch, and running `db:import` again changes nothing.
- [ ] `scripts/verify-import.ts` passes.
- [ ] The guard blocks all write scripts when `DATABASE_URL` is set to the live value (test once by temporarily exporting `DATABASE_URL=$LIVE_DATABASE_URL` in the shell and running `bun run db:seed` — it must refuse).
- [ ] lint, typecheck and build pass (the old app pages will break because the old tables are gone; **delete the old pages and components now** — see Phase 2 step 1 — or the build cannot pass).

**Commit:** `feat(db): new schema with kinds, category tree, global tags, visibility and pgvector; import old bookmarks`

---

## Phase 2 — Design system and app shell

**Mockups:** every image shows the shell. Sidebar source: `docs/mockup-source/Sidebar.dc.html`.

1. **Delete old code:** `src/app/[slug]`, `src/app/admin`, `src/app/articles`, `src/app/benchmarks`, `src/app/md`, `src/app/submit`, `src/app/prompts` (rebuilt later), the old `src/app/page.tsx` content, all files in `src/components/`, `src/actions/` (move `fetchUrlMetadata` logic into `src/lib/metadata.ts` first; keep `upload.ts` logic in `src/lib/cloudinary.ts`), `src/utils/graph-config.ts`. Remove packages: `bun remove d3-force @types/d3-force react-force-graph-2d framer-motion react-hot-toast`.
2. **Install:** `bun add motion sonner cmdk geist` and initialise shadcn: `bunx shadcn@latest init` (style: new-york, base colour: neutral, CSS variables: yes). Add components: `bunx shadcn@latest add button input textarea dialog sheet popover dropdown-menu command tooltip checkbox switch tabs scroll-area separator sonner`.
3. **Tokens:** write the design tokens from this file into `globals.css` and map shadcn variables to them. Body background `--bg-app`, text `--text-1`, Geist font.
4. **Viewer helper** `src/lib/viewer.ts`:
   ```ts
   export type Role = "visitor" | "user" | "pro" | "admin";
   export type Viewer = { userId: string | null; role: Role; canSeePro: boolean; isAdmin: boolean };
   export async function getViewer(): Promise<Viewer>  // auth.api.getSession({ headers: await headers() })
   export async function requireAdmin(): Promise<Viewer> // throws Error("Unauthorized") unless role === "admin"
   ```
   Map better-auth `user.role`: `"admin"` → admin, `"pro"` → pro, anything else signed-in → user, no session → visitor. Wrap `getViewer` in React `cache()`.
5. **Query helpers** `src/lib/queries/`: `getSidebarData(viewer)` returns: the `library` category tree (nested, with bookmark counts per node **including descendants**, counting only bookmarks visible to the viewer), total bookmark count, prompt count, "added in the last 7 days" count, pinned bookmarks (newest `pinnedAt` first, max 5), and for admins the "needs attention" count (bookmarks with no category, or no tags, or empty notes).
6. **Shell layout** `src/app/(site)/layout.tsx`: a flex row. Left: sidebar 240px wide on `--bg-app`. Right: the panel (`--bg-panel`, 1px `--border`, radius 14px, margin `8px 8px 8px 0`, inner top highlight `inset 0 1px 0 rgba(255,255,255,0.03)`). The panel scrolls; the sidebar is sticky and scrolls on its own if taller than the screen.
7. **Sidebar** (`src/components/shell/Sidebar.tsx` server + `SidebarTree.tsx` client). Match `Sidebar.dc.html` exactly, top to bottom:
   - Logo tile (26px, `--text-1` background, dark glyph) + text **devbin**.
   - Search button "Search everything…" with `⌘K` kbd (opens the palette in Phase 9; until then it does nothing).
   - Nav: Home (`/`), Library (`/library`, total count), Prompts (`/prompts`, count), Recently added (`/library?sort=newest&added=7d`, amber dot + "N new" when N > 0). Icons coloured: Home `--cat-orange`, Library `--cat-blue`, Prompts `#b097f2`, Recently added `--cat-sky`.
   - "Categories" label (+ link to `/taxonomy` for admins). The tree: top-level rows show the category's lucide icon in its colour (resolve the icon name dynamically from `lucide-react` with a safe fallback icon); child rows have no icon, are indented and have 1px vertical guide lines (`rgba(255,255,255,0.09)`) like the mockup. Click a parent row's chevron area to expand/collapse; click the label to navigate to `/c/<path>`. Remember open/closed state in `localStorage` (wrap in try/catch). Auto-expand the ancestors of the current category. Active row: background `#26262a`, white text.
   - "Pinned": up to 5 pinned bookmarks; each opens its URL in a new tab.
   - Admin only: "Admin" section with **Manage bookmarks** (amber "N to fix" when needs-attention > 0) and **Taxonomy**.
   - Bottom, admin: "Add bookmark" row with `N` kbd (opens quick-add in Phase 6) and the profile row (avatar initial, name, "Owner"); clicking the profile row opens a dropdown with "Sign out".
   - Bottom, visitor: the card "Search with AI — Get an explanation of which tools fit your project." with a **Sign in** button linking to `/login`, and a small "Suggest a link" link to `/suggest`.
8. **Mobile (< 900px):** the sidebar is hidden; a top bar shows the logo, a search icon and a menu button that opens the sidebar in a shadcn `Sheet` from the left. The panel has no margin on mobile.
9. **Root layout:** `<title>` template `"%s · devbin"`, default `devbin`; add `<Toaster />` from sonner, dark.
10. Temporary `/` page: render "Home is built in Phase 11" inside the panel so the shell can be checked.

**Done when**
- [ ] Old pages/components/packages are gone; lint, typecheck and build pass.
- [ ] The shell matches the sidebar in `public/mockups/library-visitor.png` (signed out) and `library-admin.png` (signed in) — colours, spacing, icons, guide lines, counts.
- [ ] Counts come from the database and hide `pro` bookmarks from visitors.
- [ ] Mobile: drawer opens and closes; no horizontal scroll at 375px wide.

**Commit:** `feat(ui): design tokens, app shell and sidebar tree`

---

## Phase 3 — Sign-in and route protection

**Mockup:** `public/mockups/login.png`, source `Login.dc.html`.

1. `src/app/login/page.tsx` (no sidebar). Match the mockup: back link "← Back to library" top-left, logo tile, heading "Sign in to devbin", subtitle "Manage the library and use AI search.", card with Email, Password (show/hide eye button), checkbox "Keep me signed in for 30 days" (when unchecked, call better-auth sign-in with `rememberMe: false`), full-width **Sign in** button, footer text "Accounts are invite-only for now. Pro sign-up is coming soon."
2. Use `authClient.signIn.email` from `src/utils/auth-client.ts`. States: loading (spinner + "Signing in…", button disabled), error (red alert box above the fields: "That email and password don't match. Check them and try again.", password field red border). On success redirect to `?next=` param if it is a relative path starting with `/`, else `/`.
3. If already signed in, `/login` redirects to `/`.
4. Disable public sign-up: in `src/utils/auth.ts` set `emailAndPassword: { enabled: true, disableSignUp: true }`. Keep the `admin` plugin. Add better-auth's built-in rate limiting (`rateLimit: { enabled: true, window: 60, max: 10 }`) .
5. `src/proxy.ts`: for `/manage` and `/taxonomy`, if there is no session cookie, redirect to `/login?next=<path>`. (Cookie presence check only, for speed. The real role check is `requireAdmin()` inside each page and action.)
6. In `/manage` and `/taxonomy` pages (placeholders for now) call `requireAdmin()`; if it throws, `redirect("/login")`.
7. Sign out: profile dropdown → `authClient.signOut()` → `router.refresh()`.

**Done when**
- [ ] Admin can sign in with `ADMIN_EMAIL`/`ADMIN_PASSWORD`; wrong password shows the error state.
- [ ] Signed out, visiting `/manage` redirects to `/login?next=/manage`, and after signing in you land on `/manage`.
- [ ] The sign-up endpoint is disabled (a POST to `/api/auth/sign-up/email` fails).
- [ ] The sidebar switches between visitor and admin modes after sign-in/out.

**Commit:** `feat(auth): devbin sign-in page, protected admin routes`

---

## Phase 4 — Library and category pages

**Mockups:** `library-visitor.png`, `library-admin.png`, `bookmark-detail.png`. Sources: `Library.dc.html`, `Detail.dc.html`.

### 4.1 Queries (`src/lib/queries/bookmarks.ts`)
`listBookmarks(viewer, { categoryPath?, includeDescendants = true, tags?: string[], sort: "newest" | "oldest" | "name" | "most-used", addedWithinDays?, limit, offset })`:
- Always filter `visibility = 'public'` unless `viewer.canSeePro`.
- Only `library` scope (exclude kinds with `hasContent = true`, i.e. prompts).
- Category filter: the category and all descendants (`categories.path = $p OR categories.path LIKE $p || '/%'`).
- Tags filter: bookmark must have **all** selected tags.
- Returns id, title, url, domain, description, imageUrl, kind name, category path names, tags, createdAt, clickCount, pinnedAt, visibility.
`getCategoryByPath(path)`, `getChildCategories(id)`, `getTagsInCategory(viewer, path)` (tags used by visible bookmarks in that subtree, with counts).

### 4.2 Pages
- `/library` — all bookmarks; title "Library", subtitle "Everything saved in devbin."
- `/c/[...path]` — `path` joined with `/`. 404 if the category does not exist. Breadcrumb `Library / Design / Inspiration`. Title = category name, subtitle = description. Subcategory tabs: "All" + direct children with counts (underline style, active underline `--text-1`). Clicking a tab navigates to the child's URL (the tabs live on the parent page; on a leaf page show the siblings with the leaf active).
- Toolbar (match mockup): dashed **Filter** button opening a popover with tag checkboxes and counts; active tag tokens `tag | name | ×`; "N items"; sort dropdown (Newest, Oldest, Name, Most used); grid/list segmented toggle. All of these are URL search params (`?tags=a,b&sort=newest&view=list`) so they survive reloads.
- Admin only: **Add** button (top bar), **Edit category** button next to the title (→ `/taxonomy?category=<id>`), "+ Subcategory" link after the tabs.

### 4.3 Cards
`BookmarkCard` (grid) — match `Library.dc.html`:
- Thumbnail box 160px high, radius 12, `--bg-raised`, 1px border. If `imageUrl` exists show it with `next/image` (`object-fit: cover`); else render the placeholder sketch from the mockup (nav dots, two headline bars, a CTA block). Add `res.cloudinary.com` and the hosts of existing image URLs to `next.config.ts` `images.remotePatterns`; if a host is unknown, fall back to a plain `<img>` with `loading="lazy"` (do not crash).
- Below: title (13.5px, 500), age ("2d", "3w", "1mo" — write `formatAge()`), one-line description, `Kind · domain`.
- Admin: `pro` bookmarks show the small indigo "🔒 Pro" chip (lucide `Lock` icon, not an emoji) after the title.
- **Click anywhere on the card → open `url` in a new tab** (`<a target="_blank" rel="noopener noreferrer">`) and fire `navigator.sendBeacon('/api/bookmarks/<id>/click')`.
- **Hover (and keyboard focus within) shows overlay controls** (opacity transition 160ms):
  - Visitor: one 30px button top-right with the lucide `Maximize2` icon → opens the detail modal.
  - Admin: checkbox top-left (selection; used later for bulk actions — for now it only toggles a local "selected" state) and a toolbar top-right: Details, Edit (opens quick-add in edit mode, Phase 6), Pin/Unpin, Move (popover with the category tree → server action `moveBookmarks`), Delete (confirm dialog). The overlay buttons are **siblings** of the `<a>`, not inside it (no nested interactive elements).
- `BookmarkList` (list view): table-like rows per mockup (favicon tile, title + domain/description, tags, kind, added).

### 4.4 Detail modal
Shadcn `Dialog`, 760px wide, match `Detail.dc.html`: big preview (image or placeholder) with close button, favicon tile, title, `Kind · domain`, Copy link button (shows a check for 2s), admin **Edit** button, **Open site ↗** primary button; description; "When to use it" box showing `notes` (hide the box if notes are empty); tags (each links to `/library?tags=<tag>`); meta list (Category with icon and link, Kind, Added, admin: Visibility); **Related**: 3 bookmarks — same category first, newest; (Phase 11 replaces this with vector similarity). Keyboard: `Esc` closes, `←/→` previous/next bookmark in the current list, `Enter` opens the site. The modal state lives in the URL (`?b=<id>`) so it can be linked; closing removes the param.

### 4.5 Click counter
`POST /api/bookmarks/[id]/click` → `UPDATE bookmarks SET click_count = click_count + 1 WHERE id = $1`. Rate limit 60/min per IP (use `rate-limit.ts`, see Appendix C). Always return 204.

### 4.6 Admin actions (`src/lib/actions/bookmarks.ts`, all start with `requireAdmin()`, validate with zod, then `revalidatePath("/", "layout")`)
`togglePin(id)`, `moveBookmarks(ids, categoryId | null)`, `deleteBookmarks(ids)`, `setVisibility(ids, "public" | "pro")`.

**Done when**
- [ ] `/library` and every `/c/...` path render real data and match the mockups.
- [ ] Visitors never see `pro` bookmarks (check by setting one to `pro` in Drizzle Studio and viewing signed out); admins see them with the Pro chip.
- [ ] Card click opens the site in a new tab and increments `click_count`.
- [ ] Details opens via the hover icon, `?b=` deep link works, keyboard shortcuts work.
- [ ] Filters, sort and view survive a reload.
- [ ] Admin pin/move/delete work and the sidebar counts update.

**Commit:** `feat(library): category pages, cards, detail modal, admin card actions`

---

## Phase 5 — Prompts page

**Mockup:** `public/mockups/prompts.png`, source `Prompts.dc.html`.

1. Prompts = bookmarks whose kind has `hasContent = true`. Groups = categories with `scope = 'prompts'` (top-level only).
2. Page header: "Prompts", subtitle "Pick one, fill in the blanks, copy. Prompts you use most rise to the top.", search input (filters title/description/content, client-side is fine for < 500 prompts), **New prompt** button (admin, opens quick-add with kind Prompt preselected).
3. Group tabs with the group icon (in its colour) and counts, plus "All". Sort dropdown: Most used (default, by `copyCount`), Newest.
4. Prompt cards (grid, min 280px): group icon tile + group name, quick **Copy** icon button (copies the raw content, shows a green check for 2s), title, description, 4-line mono preview fading out (CSS mask), footer: number of blanks ("2 blanks"), "Copied N×", source.
5. Clicking a card opens the **drawer** (absolute right panel 500px inside the content panel, or a shadcn `Sheet` on mobile):
   - Header: group tile, title, meta, close.
   - "Fill in the blanks": one input per variable. Variables are `{{name}}` in the content (regex `/\{\{([a-z0-9_]+)\}\}/gi`, unique, in order of appearance).
   - "Preview": the content with filled variables highlighted (indigo background) and empty ones shown with a dashed indigo border.
   - Footer: Edit (admin), "N blanks left" / "Ready to paste", **Copy prompt** (copies with values substituted; `⌘C` when the drawer is focused and no text is selected).
6. Every copy (card or drawer) calls server action `recordCopy(id)` → `copy_count + 1` (rate-limited per IP like clicks; no auth required).
7. Remember filled values per prompt in `sessionStorage` (try/catch).

**Done when**
- [ ] The 4 imported prompts show in the correct groups with correct blank counts.
- [ ] Filling blanks updates the preview live; copy puts the substituted text on the clipboard and increments `copy_count`.
- [ ] Matches the mockup; works on mobile with a bottom/side sheet.

**Commit:** `feat(prompts): prompts page with fill-in-the-blanks drawer`

---

## Phase 6 — Quick-add / edit bookmark (admin)

**Mockup:** `public/mockups/quick-add.png`, source `QuickAdd.dc.html`.

1. Global shortcut: pressing `N` (when focus is not in an input/textarea/contenteditable and no dialog is open) opens quick-add for admins. Also opened by the sidebar row, the Add buttons and card "Edit" (edit mode, prefilled).
2. Dialog 600px. Layout top to bottom (match the mockup):
   - **URL row** with link icon (mono font). On paste or blur, call `fetchMetadata(url)` (server action, admin only) → shows "Fetching…" then "✓ Fetched". If the URL already exists in the DB, show "Already saved — open it" with a link instead of saving a duplicate.
   - **Preview row:** thumbnail (og:image or placeholder), editable title (16px, 600), description (editable textarea, 2 rows), "Topics from GitHub: …" line when available.
   - **Property rows** (label column 84px):
     - **Kind:** segmented control of all kinds (from DB, ordered). Auto-selected from `urlPattern` (see `url-pattern.ts`: convert the glob to a regex, `*` = one path segment, match against `host + pathname` without `www.`); hint text "Matched github.com" or "Set manually". Prompt kind shows a **Content** textarea (mono, 8 rows) instead of the URL row being required.
     - **Category:** button showing `Parent / Leaf` that opens a `Command` popover with the full tree (search, keyboard). Below it: "Suggested from similar bookmarks. Also fits: <a> <b>" — suggestions come in Phase 11; until then show nothing.
     - **Tags:** the TagPicker (below).
     - **Visibility:** segmented Public / 🔒 Pro only, hint "Everyone can see it" / "Only you and paid members can see it".
     - **Notes:** textarea, hint "When you'd reach for it. AI search reads this."
   - **Footer:** checkbox "Add another" (keeps the dialog open and clears it after save), Cancel (`esc`), **Save** (`⌘↵` / `Ctrl+↵`).
3. **TagPicker** (`cmdk`): selected tags as chips with ×; input; dropdown sections "From similar bookmarks" (Phase 11; hidden until then), "Recent" (last 5 tags used on any bookmark), then all tags filtered by the input with usage counts. `↑/↓` move, `Enter` adds the highlighted tag, `Shift+Enter` creates a new tag from the input (normalised with `normaliseTag()` from `src/lib/tags.ts`: lowercase, trim, spaces/underscores/slashes → `-`, strip characters other than `a-z0-9.-`, collapse repeated `-`), `Backspace` on empty input removes the last chip.
4. **Metadata fetcher** `src/lib/metadata.ts` (reuse the old `fetchUrlMetadata` logic): fetch with a 8s timeout and a browser-like User-Agent; read `og:title`/`<title>`, `og:description`/meta description, `og:image` (resolve relative URLs), favicon. GitHub repo URLs: also call `https://api.github.com/repos/{owner}/{repo}` (no token) → description and `topics` (suggest topics as tags). Hugging Face model/space URLs: `https://huggingface.co/api/models/{id}` or `/api/spaces/{id}` → `pipeline_tag` and `tags` (suggest the useful ones). **No star counts.** Never throw to the UI; return partial data.
5. Save → server action `saveBookmark(input)` (admin): zod-validate; compute `domain` from URL (no `www.`); upload a remote og:image to Cloudinary (folder `devbin/thumbnails`) and store the Cloudinary URL (if the upload fails, store the original URL); upsert tags by slug; insert or update; `revalidatePath("/", "layout")`; toast "Saved". (Phase 11 adds: embed after save.)

**Done when**
- [ ] Pasting a GitHub URL fills title/description/image, selects kind Repo, and suggests its topics.
- [ ] The whole flow works with the keyboard only: `N`, paste, Tab through fields, tags with Enter, `⌘↵` saves.
- [ ] Editing an existing bookmark from a card works and keeps its tags.
- [ ] Duplicate URLs are detected.

**Commit:** `feat(admin): quick-add and edit dialog with tag picker and metadata fetch`

---

## Phase 7 — Manage bookmarks (admin)

**Mockup:** `public/mockups/manage.png`, source `Manage.dc.html`.

1. `/manage` page (`requireAdmin()`). Header: "Manage bookmarks", subtitle, buttons **Export JSON** (downloads all bookmarks with category paths, kind, tags, visibility, notes, content as a `.json` file) and **Add**. (No "Import" button — not needed.)
2. Amber notice when needs-attention > 0: "N bookmarks still need a category, tags or notes." + **Review them** (switches to that view).
3. Views (underline tabs, in the URL `?view=`): **All**, **Needs attention** (amber count), **Added this week**, and **Suggestions** (Phase 10; hide until then).
4. Filter row: text filter (title/URL), dropdown filters Kind, Category, Tag, Visibility.
5. Table (horizontal scroll under 940px): checkbox, Name (favicon tile, title, domain), Kind, Category (icon + path; if empty an amber dashed "Set category" chip that opens the category picker for that row), Tags (chips; "No tags" in amber), Notes (green check or amber "Missing"), Added. Header checkbox with indeterminate state. Shift-click selects a range. Selected rows have `rgba(139,140,248,0.08)` background. Paginate 50 per page.
6. **Bulk bar** (fixed at the bottom-centre of the panel when ≥ 1 row is selected): "N selected ×", **Move to…** (`M`, opens the category command popover above the bar), **Add tags** (`T`, TagPicker popover; adds, never removes), **Set kind**, **Visibility** (Public / Pro), **Delete** (confirm dialog that states the number). Each calls a server action from Phase 4.6 or `addTags(ids, names)` / `setKind(ids, kindId)`; after success: toast, clear selection, refresh.
7. Clicking a row's title opens quick-add in edit mode.

**Done when**
- [ ] Needs-attention view lists exactly the bookmarks missing a category, tags or notes.
- [ ] Selecting 3 rows and moving them updates the table and the sidebar counts.
- [ ] Keyboard shortcuts M and T work while rows are selected.

**Commit:** `feat(admin): manage bookmarks table with bulk actions`

---

## Phase 8 — Taxonomy (admin)

**Mockup:** `public/mockups/taxonomy.png`, source `Taxonomy.dc.html`.

`/taxonomy` with tabs Categories / Kinds / Tags (`?tab=`). All actions `requireAdmin()`.

### Categories tab
- Scope switch at the top: **Library** / **Prompt groups**.
- Left: the tree editor. Rows: drag handle, icon tile (top level), name, count; hover actions: "+ add subcategory" (hidden at depth 3), "…" menu (Rename, Delete). Drag to **reorder among siblings** with `@dnd-kit/sortable` (saves `sortOrder`). Changing the parent is done in the inspector, not by dragging.
- Right: inspector for the selected category (`?category=<id>`): Name, Slug (auto from name, editable), Parent (select; excludes itself and its descendants; disallow anything that would make depth > 3), Icon picker (top level only: grid of 12 common lucide icons + a search input over all lucide icon names), Colour (8 swatches from the tokens; top level only), Description. Children show the note "Subcategories use their parent's icon and colour." **Save** button.
- **Path maintenance:** when a slug or parent changes, recompute `path` for the category **and all descendants** in one transaction-like sequence.
- **Delete:** blocked if the category has children ("Move or delete its subcategories first"). Otherwise the dialog asks where its bookmarks go: another category or "Uncategorized". Then delete.
- "New category" button creates one at the top level (or under the selected parent with "+ add subcategory").

### Kinds tab
Table: icon, name, slug, **Body editor** switch (`hasContent`), **Auto-detect from URL** (`urlPattern`, editable inline, mono), items count, "…" (Rename, Delete — blocked while items use it). **New kind** row. Explanation text under the table (copy from the mockup).

### Tags tab
- Cleanup suggestions box (indigo): (a) likely duplicates — pairs of tags whose keys are equal after: lowercase, remove non-alphanumerics, strip a trailing `s`, strip a trailing `js` (e.g. `react`/`reactjs`, `llm`/`llms`); offer **Merge into <the more-used one>**; (b) unused tags (0 bookmarks) → **Delete them**.
- Search + table: tag, usage bar + count, "Mostly in" (top 2 top-level categories), hover actions **Rename** (normalised; if the new name exists, offer merge) and **Merge…** (pick target).
- Merge = re-point `bookmark_tags` rows to the target (ignore conflicts), delete the source tag.

**Done when**
- [ ] Renaming "Inspiration" to another slug updates all descendant paths and the sidebar links work.
- [ ] Depth > 3 and cycles are impossible.
- [ ] Merging two tags moves all their bookmarks to one tag.
- [ ] Toggling "Body editor" on a kind makes its bookmarks appear on the Prompts page.

**Commit:** `feat(admin): taxonomy editor for categories, kinds and tags`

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
- `scripts/embed-all.ts` (guarded): embeds every bookmark where `embedding IS NULL` or `--all` flag; 5 requests at a time with a 300ms pause between batches; prints progress. Add `"db:embed": "bun scripts/embed-all.ts"`. Run it once on the branch DB.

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

1. `scripts/backfill-thumbnails.ts` (guarded): for bookmarks with a URL and no `imageUrl`, fetch metadata, upload og:image to Cloudinary, save. Then for bookmarks whose `imageUrl` is not on `res.cloudinary.com`, re-upload to Cloudinary (so `next/image` works with one remote pattern). Add `"db:thumbnails"`. Run it.
2. Empty states for: empty category, no search results ("No matches. Try fewer words, or ask AI."), no prompts in a group, empty manage views.
3. Loading states: `loading.tsx` skeletons for library, category, prompts, manage (use the card placeholder shapes).
4. `not-found.tsx` and `error.tsx` inside the shell, in the same style.
5. Accessibility pass: every icon-only button has `aria-label`; focus rings visible; dialogs trap focus; colour contrast of small text never below `--text-4` on `--bg-panel`.
6. Metadata: per-page `<title>` ("Inspiration · devbin"), description, and Open Graph tags for category pages.
7. Replace `README.md` with: what devbin is, stack, setup (`bun install`, env vars from `example.env`, `bun run db:migrate`, `bun run db:seed`, `bun run dev`), scripts list, link to `phases.md` and `brainstorming.md`. Replace `CODEBASE.md` with a short description of the NEW structure (folders, data model, where queries/actions live, the visibility rule).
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

## Not in scope (do NOT build)

Public sign-up, payments, the Pro plan purchase flow, light mode, browser extension, multiple users' collections, comments, analytics dashboards, redirects from old URLs, star counts from GitHub. If the owner asks for these later, they will get their own plan.

---

## Appendix A — `src/db/schema/content.ts`

```ts
import { relations, sql, type SQL } from "drizzle-orm";
import {
  pgTable, pgEnum, text, timestamp, integer, boolean, vector, index, uniqueIndex,
  primaryKey, customType, type AnyPgColumn,
} from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date());

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const categoryScope = pgEnum("category_scope", ["library", "prompts"]);
export const visibility = pgEnum("visibility", ["public", "pro"]);
export const suggestionStatus = pgEnum("suggestion_status", ["pending", "approved", "rejected"]);

export const kinds = pgTable("kinds", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  icon: text("icon").notNull().default("bookmark"),        // lucide icon name
  hasContent: boolean("has_content").notNull().default(false), // true → body editor, shows on Prompts page
  urlPattern: text("url_pattern"),                          // e.g. "github.com/*/*"
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const categories = pgTable("categories", {
  id: id(),
  parentId: text("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "restrict" }),
  scope: categoryScope("scope").notNull().default("library"),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  path: text("path").notNull(),                 // "design/inspiration/portfolios"
  description: text("description"),
  icon: text("icon"),                           // lucide name, top level only
  color: text("color"),                         // hex from the 8 category colours, top level only
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("categories_scope_path_unique").on(t.scope, t.path),
  index("categories_parent_idx").on(t.parentId),
]);

export const tags = pgTable("tags", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: createdAt(),
});

export const bookmarks = pgTable("bookmarks", {
  id: id(),
  legacyId: text("legacy_id").unique(),         // id from the old schema (import only)
  kindId: text("kind_id").notNull().references(() => kinds.id, { onDelete: "restrict" }),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  url: text("url"),                             // null for prompts written in devbin
  domain: text("domain"),                       // "github.com" (no www)
  description: text("description"),
  notes: text("notes"),                         // "when / why to use it" — used by AI search
  content: text("content"),                     // prompt body (kinds with hasContent)
  imageUrl: text("image_url"),
  visibility: visibility("visibility").notNull().default("public"),
  pinnedAt: timestamp("pinned_at", { withTimezone: true }),
  clickCount: integer("click_count").notNull().default(0),
  copyCount: integer("copy_count").notNull().default(0),
  embedding: vector("embedding", { dimensions: 768 }),
  embeddedAt: timestamp("embedded_at", { withTimezone: true }),
  searchTsv: tsvector("search_tsv").generatedAlwaysAs(
    (): SQL => sql`setweight(to_tsvector('english', coalesce(${bookmarks.title}, '')), 'A') ||
                   setweight(to_tsvector('english', coalesce(${bookmarks.description}, '')), 'B') ||
                   setweight(to_tsvector('english', coalesce(${bookmarks.notes}, '')), 'B') ||
                   setweight(to_tsvector('english', coalesce(${bookmarks.domain}, '')), 'C')`
  ),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("bookmarks_url_unique").on(t.url).where(sql`${t.url} is not null`),
  index("bookmarks_category_idx").on(t.categoryId),
  index("bookmarks_kind_idx").on(t.kindId),
  index("bookmarks_created_idx").on(t.createdAt),
  index("bookmarks_search_idx").using("gin", t.searchTsv),
  index("bookmarks_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
]);

export const bookmarkTags = pgTable("bookmark_tags", {
  bookmarkId: text("bookmark_id").notNull().references(() => bookmarks.id, { onDelete: "cascade" }),
  tagId: text("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
}, (t) => [
  primaryKey({ columns: [t.bookmarkId, t.tagId] }),
  index("bookmark_tags_tag_idx").on(t.tagId),
]);

export const suggestions = pgTable("suggestions", {
  id: id(),
  url: text("url").notNull(),
  note: text("note"),
  email: text("email"),
  status: suggestionStatus("status").notNull().default("pending"),
  ipHash: text("ip_hash"),
  createdAt: createdAt(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),                // e.g. "search:<ipHash>"
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});

// relations
export const kindsRelations = relations(kinds, ({ many }) => ({ bookmarks: many(bookmarks) }));
export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, { fields: [categories.parentId], references: [categories.id], relationName: "tree" }),
  children: many(categories, { relationName: "tree" }),
  bookmarks: many(bookmarks),
}));
export const bookmarksRelations = relations(bookmarks, ({ one, many }) => ({
  kind: one(kinds, { fields: [bookmarks.kindId], references: [kinds.id] }),
  category: one(categories, { fields: [bookmarks.categoryId], references: [categories.id] }),
  tags: many(bookmarkTags),
}));
export const tagsRelations = relations(tags, ({ many }) => ({ bookmarks: many(bookmarkTags) }));
export const bookmarkTagsRelations = relations(bookmarkTags, ({ one }) => ({
  bookmark: one(bookmarks, { fields: [bookmarkTags.bookmarkId], references: [bookmarks.id] }),
  tag: one(tags, { fields: [bookmarkTags.tagId], references: [tags.id] }),
}));
```
If `drizzle-kit generate` fails on any line (for example the generated column or the HNSW index), do not remove the feature: keep the column in the schema and add the failing part as raw SQL in a third custom migration (`bunx drizzle-kit generate --custom --name search_indexes`), then tell the owner what you changed.

---

## Appendix B — Import rules (`scripts/import-bookmarks.ts`)

Inputs: `migration/export.json` (`bookmarks[]`: `id, type, oldCategory, title, url, description, imageUrl, content, createdAt, tags`) and `migration/bookmark-map.json` (array of `{ oldId, title, url, oldCategory, newCategory, kind, tags, visibility, duplicateOf, skip }`).

1. For each map entry: skip it if `skip === true` or `duplicateOf !== null`.
2. Find the export row with `id === oldId`. If missing, stop with an error.
3. **Kind:** look up `kinds.slug === entry.kind`.
4. **Category:** if `entry.newCategory` is null → `categoryId = null`. If it starts with `prompts-` → the category with `scope = 'prompts'` and `path = entry.newCategory`. Otherwise → `scope = 'library'` and `path = entry.newCategory`. If not found, stop with an error.
5. **Bookmark row:** `legacyId = oldId`, `title = entry.title` (trimmed), `url = export.url` (null for prompts), `domain` = hostname without `www.` (null if no URL), `description = export.description`, `content = export.content`, `imageUrl = export.imageUrl`, `notes = null`, `visibility = entry.visibility`, `createdAt = export.createdAt` (keep the original date), `kindId`, `categoryId`.
6. Upsert by `legacyId` (`onConflictDoUpdate`), so re-running updates instead of duplicating.
7. **Tags:** for each name in `entry.tags` (already normalised): upsert into `tags` by `slug` (`name = slug = the tag`), then insert into `bookmark_tags` with `onConflictDoNothing`.
8. Print a summary: inserted/updated counts, per top-level category counts, total tags.

---

## Appendix C — Rate limiting (`src/lib/rate-limit.ts`)

Fixed window in Postgres:
```ts
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<{ ok: boolean }>
```
One SQL statement:
```sql
INSERT INTO rate_limits (key, count, window_start) VALUES ($key, 1, now())
ON CONFLICT (key) DO UPDATE SET
  count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $window) THEN 1 ELSE rate_limits.count + 1 END,
  window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $window) THEN now() ELSE rate_limits.window_start END
RETURNING count;
```
`ok = count <= limit`. IP: first value of `x-forwarded-for`, else `x-real-ip`, else `"unknown"`. Never store raw IPs: key on `sha256(ip + BETTER_AUTH_SECRET)` (first 32 hex chars). Limits used in this plan: clicks/copies 60/min, palette search 60/min, home search 30/min, suggestions 5/hour, explain 30/day per pro user.

---

## Appendix D — Explanation prompt (Phase 12)

**System instruction:**
```
You help a developer choose tools from their personal bookmark library.
You will get the developer's request and a numbered list of bookmarks (id, title, kind, category, description, notes).
Only talk about the bookmarks in the list. Never invent tools, links or facts that are not in the list.
Answer in JSON Lines, nothing else:
- First line: {"summary": "<2 to 4 sentences. Recommend which bookmarks to use for what, in order of usefulness. Mention them by title.>"}
- Then one line per bookmark you would recommend, best first: {"id": "<bookmark id>", "why": "<one short sentence, max 18 words, saying when to use it for this request>"}
Skip bookmarks that do not fit the request. Plain text inside the strings, no markdown.
```
**User message:**
```
Request: {query}

Bookmarks:
1. id={id} | {title} | {kind} | {category path}
   {description}
   Notes: {notes}
2. ...
```
Parse each streamed line with `JSON.parse` inside try/catch; ignore lines that fail to parse.
