# Part A — Foundation (Phases 0–3)

> Before starting a phase: read `phases/00-rules.md` and `PROGRESS.md`, then **only your phase** below. "Appendix X" means the section in `phases/appendix.md`. Design tokens and the folder structure are in `phases/00-rules.md`.

Status: **complete** (see `PROGRESS.md`). Kept for reference; do not redo these phases.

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
  if (!live) throw new Error("LIVE_DATABASE_URL is not set. Refusing to write. See phases/part-a.md, Phase 0.");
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
3. **Tokens:** write the design tokens from `phases/00-rules.md` into `globals.css` and map shadcn variables to them. Body background `--bg-app`, text `--text-1`, Geist font.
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
