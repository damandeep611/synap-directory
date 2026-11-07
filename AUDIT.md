# Audit — synap-directory — 2026-11-07
Scope: every file under `src/` (44 files, ~5.3k lines), `scripts/`, `migrations/` (SQL + journal), `package.json`, `bun.lock` (versions), `next.config.ts`, `tsconfig.json`, `drizzle.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `.gitignore`, `.env.example`, `README.md`, `claude.md`, `GEMINI.md`, `git log`, `bun audit --json`, and installed versions read from `node_modules/*/package.json`. I also ran two read-only checks: Better Auth's rate-limit defaults in `node_modules/better-auth/dist`, and a one-line `node -e` to test what `z.string().url()` accepts.
Not read: `.env` (secrets; never opened), `auth.md` (vendor notes, not code), `.next/` (build output), the live database (no DB access; the schema comes from migrations, which may differ if `drizzle-kit push` was ever used). No running URL was given, so **all UI findings come from code only. No screenshots.**
Versions: next 16.0.10, react 19.2.1, react-dom 19.2.1, drizzle-orm 0.45.1, better-auth 1.4.18 (range `^1.4.7`), zod 4.3.6, tailwindcss 4.1.18, framer-motion 12.34.0, lucide-react 0.561.0, Bun 1.4.4

## The roast
- Next.js 16.0.10 has four critical advisories open, including unauthenticated RCE via the image optimizer, and this app serves an `.avif` through `next/image`. [SEC-01]
- The delete-category button wraps a foreign-key violation in a green "Category deleted" toast. Nothing gets deleted, and you're told it worked. [DES-01]
- `bookmark_tags` has no primary key. The `onConflictDoNothing()` beside it is a placebo, and the "polymorphic 1:1" model is held together by good intentions. [DES-02]
- The home page sends one HTTP request to Neon per category. That's an N+1 with a 30ms round trip on every N. [PERF-01]
- `import * as LucideIcons` sits in a component rendered by the root layout, so all 1,500 icons ride along on every page so the sidebar can show maybe twelve. [PERF-02]
- On a 390px phone the fixed 256px sidebar leaves 134px for content. That's a sidebar with a small website attached. [UI-01]
- There are two design systems: the October redesign (zinc, Inter, 13px) and the earlier work (white-alpha, Times-New-Roman italic, yellow glow blobs). Click from Explore to Submit and you switch eras. [UI-02, UI-03]
- The public "Submit Resource" form posts to an admin-only action, so every visitor's submission bounces with "Unauthorized". [DES-04]
- `getResourceTypes` writes to the DB, needs no login, and runs four INSERTs on every dashboard load. Treating it as a getter is generous. [SEC-04]

## Summary
This is a single-admin directory. The real enforcement layer (admin role checks inside every mutating Server Action) is done correctly, which is why nothing here is a direct public data-write hole. The biggest risks are: (1) framework and auth-library versions with critical/high advisories (SEC-01/02); (2) data-integrity gaps in the polymorphic model: no constraints, no transactions, deletes that silently fail (DES-01/02/03); (3) a home page and global layout that won't scale past a few dozen categories and ship far too much JS (PERF-01/02). The UI is split across two incompatible visual systems and has no mobile layout.

## Top 10 priorities
1. [SEC-01] Upgrade Next.js 16.0.10. Critical/high advisories (RCE in image optimizer, Server Action DoS, CSRF bypass). Critical
2. [DES-01] Category/section delete fails on the FK, but the UI reports success. High
3. [DES-02] Polymorphic integrity isn't enforced: no PK on `bookmark_tags`, no UNIQUE on extension `bookmark_id`, no URL uniqueness. High
4. [PERF-01] Explore page runs one DB round trip per category. High
5. [PERF-02] Whole lucide-react namespace bundled into every page via the root-layout sidebar. High
6. [SEC-02] Better Auth 1.4.18 (2 critical / 8 high advisories) and drizzle-orm 0.45.1 (identifier SQLi advisory) need upgrading. High
7. [UI-01] No mobile layout. Fixed 256px sidebar plus a hard margin. High
8. [DES-03] Multi-table writes aren't atomic, so a partial failure leaves orphan "Untitled" bookmarks. Medium
9. [SEC-03] Public sign-up is open, and `/admin` forwards any session to the dashboard. Medium
10. [DES-04] Public submit form calls an admin-only action. "Apply Now" is a dead button. Medium

## Findings
| ID | Area | Severity | Confidence | Location | One-line issue |
|----|------|----------|------------|----------|----------------|
| SEC-01 | Security | Critical | Medium | package.json:23 | next 16.0.10 is inside ranges of 4 critical + 15 high advisories |
| SEC-02 | Security | High | Medium | package.json:13 | better-auth 1.4.18 / drizzle-orm 0.45.1 have open critical/high advisories |
| SEC-03 | Security | Medium | High | src/utils/auth.ts:13 | Public sign-up enabled; `/admin` and dashboard only check "has a session" |
| SEC-04 | Security | Medium | High | src/actions/sidebar.ts:169 | Unauthenticated Server Action performs DB writes |
| SEC-05 | Security | Medium | Medium | src/actions/bookmarks.ts:33 | URL validation accepts any scheme/internal IPs; scraper fetch has no timeout, size cap, or redirect control |
| SEC-06 | Security | Low | Medium | src/utils/auth.ts:7 | Login rate limiting is Better Auth's default: production-only and in-memory |
| SEC-07 | Security | Low | High | src/actions/upload.ts:21 | Upload action has no file type or size validation |
| SEC-08 | Security | Low | High | src/actions/bookmarks.ts:250 | Raw error messages (incl. DB errors) returned to the client |
| SEC-09 | Security | Low | High | next.config.ts:3 | No security headers / CSP configured anywhere |
| PERF-01 | Performance | High | High | src/actions/sidebar.ts:47 | N+1: one Neon HTTP query per category on the home page |
| PERF-02 | Performance | High | High | src/components/SidebarClient.tsx:7 | `import * as LucideIcons` in a root-layout client component |
| PERF-03 | Performance | Medium | High | src/app/page.tsx:10 | Sequential awaits and duplicate category queries on home and category pages |
| PERF-04 | Performance | Medium | High | migrations/0000_bumpy_steel_serpent.sql:74 | No indexes on any FK or sort column |
| PERF-05 | Performance | Medium | Medium | src/actions/bookmarks.ts:239 | Mutations don't revalidate `/` or the layout, so the feed and sidebar counts go stale |
| PERF-06 | Performance | Medium | High | src/actions/sidebar.ts:139 | Unbounded queries return every row (and full post bodies) with no limit |
| PERF-07 | Performance | Medium | High | src/app/admin/dashboard/page.tsx:139 | Dashboard is a 1,237-line client page loading data via actions in `useEffect` |
| PERF-08 | Performance | Low | High | src/app/benchmarks/page.tsx:1 | Static pages made fully client-side just for entrance animations; third-party noise texture |
| DES-01 | Design | High | High | src/app/admin/dashboard/page.tsx:288 | Section/category delete blocked by FK; UI toasts success anyway |
| DES-02 | Design | High | High | src/db/schema/content.ts:99 | Polymorphic model has no DB-level integrity (PK, UNIQUE, URL dedupe) |
| DES-03 | Design | Medium | High | src/actions/bookmarks.ts:202 | Multi-table inserts not atomic; tag inserts in a loop |
| DES-04 | Design | Medium | High | src/components/MarkdownSubmissionForm.tsx:14 | Public submit form calls admin-only action; CTA buttons have no handlers |
| DES-05 | Design | Medium | High | src/components/SidebarSectionPage.tsx:16 | No data-access layer; DB queries in components; flatten logic copied 4× |
| DES-06 | Design | Medium | High | src/components/ResourceFeed.tsx:121 | Card type decided by category slug, not resource type; posts never get a category |
| DES-07 | Design | Medium | High | src/actions/sidebar.ts:293 | Category slugs can collide with static routes (`prompts`, `admin`, …) |
| DES-08 | Design | Low | High | src/components/NeuralGraph.tsx:1 | ~600 lines of dead code, 3 unused deps, never-written `deleted_at` column |
| DES-09 | Design | Low | High | src/actions/sidebar.ts:12 | Duplicated helpers, config, and types |
| DES-10 | Design | Low | High | src/app/admin/dashboard/page.tsx:84 | 1,237-line god component with 20+ `useState`s |
| DES-11 | Design | Medium | High | src/app/page.tsx:12 | No error/loading boundaries; DB failures render as "empty" |
| DES-12 | Design | Low | High | src/actions/markdown-posts.ts:16 | Unchecked casts, `any`, no runtime env validation |
| DES-13 | Design | Low | High | package.json:5 | Zero tests; no test runner |
| DES-14 | Design | Low | High | .gitignore:34 | `.env.example` is git-ignored and missing 3 required vars |
| UI-01 | UI | High | High | src/app/layout.tsx:39 | No mobile layout: fixed 256px sidebar and hard left margin at all widths |
| UI-02 | UI | High | High | src/app/admin/dashboard/page.tsx:468 | Two coexisting visual systems (zinc/sans vs white-alpha/serif) |
| UI-03 | UI | Medium | High | src/app/globals.css:14 | `font-mono` token points to an undefined var; `font-serif` has no font loaded |
| UI-04 | UI | Medium | High | src/components/SidebarSectionPage.tsx:87 | Page titles inconsistent or missing; category page never shows its name |
| UI-05 | UI | Medium | High | src/components/ResourceFeed.tsx:91 | Three card heights in one grid; four different grid column schemes |
| UI-06 | UI | Medium | High | src/components/SidebarClient.tsx:42 | Accent color sprawl: 9+ hue families, 4 focus colors, 7 near-black backgrounds |
| UI-07 | UI | Medium | High | src/components/ResourceFeed.tsx:54 | No shared primitives; ≥9 button, ≥7 input, 6 empty-state variants |
| UI-08 | UI | Medium | High | src/app/admin/dashboard/page.tsx:496 | Accessibility: 0 `aria-label`s, hover-only delete buttons, no focus-visible, unlinked labels |
| UI-09 | UI | Low | High | src/components/MarkdownCard.tsx:38 | 9 arbitrary px font sizes and 9 radius variants |
| UI-10 | UI | Low | High | src/app/admin/dashboard/page.tsx:455 | Inconsistent loading states; stale/fake content ("5 MIN", "Q1 2026") |

---

### SEC-01 — Next.js 16.0.10 is inside multiple critical advisory ranges
- Location: package.json:23
- Evidence:
  ```
  "next": "16.0.10",
  ```
  `bun audit` reports for `next`: 4 critical, 15 high, 18 moderate, 4 low. Titles include "Unauthenticated Remote Code Execution in Image Optimization API when AVIF files are used (>=16.0.0 <16.3.3)", "…when SVG files are used (>=16.0.0 <=16.4.0)", "Denial of Service in App Router using Server Actions", "null origin can bypass Server Actions CSRF checks (<16.1.7)". The app uses `next/image` with `/gradients/explore-bg.avif` (src/app/md/[id]/page.tsx:25 → src/components/ExploreHeader.tsx:41).
- Why it matters: Every Server Action in this app is a public POST endpoint, and the image optimizer is reachable without auth. Several advisories target exactly those surfaces.
- Suggested direction: Upgrade to the newest patched 16.x and re-run `bun audit`. Check each advisory's applicability (self-hosted vs Vercel) against the official Next.js security advisories. I did not map CVE numbers.
- Roast: The image pipeline's threat model currently includes "someone sends a JPEG and gets a shell".

### SEC-02 — Better Auth and Drizzle versions with open advisories
- Location: package.json:13 (`"better-auth": "^1.4.7"`, installed 1.4.18), package.json:16 (`"drizzle-orm": "^0.45.1"`)
- Evidence: `bun audit` for `better-auth`: 2 critical, 8 high (e.g. "OAuth state can be used as a Magic Link to sign in as another user (>=1.4.0-beta.18 <1.7.7)"). For `drizzle-orm`: "SQL injection via improperly escaped SQL identifiers (<0.45.2)". Transitive `undici` (via cheerio) has 10 high.
- Why it matters: Most Better Auth advisories hit OAuth/OIDC/magic-link plugins this app doesn't enable (only email/password + admin), so real exposure is likely lower. Applicability wasn't verified. Drizzle's issue needs dynamic identifiers, which this code doesn't build.
- Suggested direction: Bump better-auth past 1.7.7 and drizzle-orm to ≥0.45.2, re-run the audit, and check the remaining advisories against the plugins you actually use.
- Roast: The auth library has more critical advisories than this app has auth features.

### SEC-03 — Open self-registration, and admin pages gate on "any session"
- Location: src/utils/auth.ts:13; src/app/admin/page.tsx:18; src/app/admin/dashboard/page.tsx:133
- Evidence:
  ```
  emailAndPassword: {
    enabled: true,
  },
  ```
  ```
  if (!isPending && session) {
    router.push("/admin/dashboard");
  ```
- Why it matters: Anyone can `POST /api/auth/sign-up/email` and create rows in your `user` table. That account then lands on the admin dashboard UI (no role check on the page). Server Actions still reject it, so there's no data breach, but you get junk accounts, a free credential-stuffing target, and a confusing half-working admin shell.
- Suggested direction: Set `disableSignUp: true` (admin is seeded by script anyway), and gate the dashboard on `role === "admin"` server-side (layout or page) rather than client-side session presence.
- Roast: The door says "Restricted Environment. Unauthorized access attempts will be logged", and registration is open to the whole internet.

### SEC-04 — Unauthenticated Server Action writes to the database
- Location: src/actions/sidebar.ts:169
- Evidence:
  ```
  export async function getResourceTypes() {
      const defaults = ["Link", "Article", "Tool", "Post"];
      for (const name of defaults) {
          await db.insert(resourceTypes).values({
  ```
- Why it matters: It's exported from a `"use server"` file, so it's a public POST endpoint. Anyone can trigger 4 INSERT attempts + 1 SELECT per request without logging in (5 Neon HTTP round trips). The writes are idempotent, so the impact is DB load and write amplification, not data corruption.
- Suggested direction: Move seeding into a migration or seed script and make this a pure read, or gate it behind the admin check like its siblings.
- Roast: A getter with side effects and no bouncer.

### SEC-05 — Scraper accepts any URL scheme/host, follows redirects, has no timeout or size cap
- Location: src/actions/bookmarks.ts:33, :112
- Evidence:
  ```
  const fetchMetadataSchema = z.object({
    url: z.string().url(),
  });
  ...
  const response = await fetch(url, {
  ```
  I checked that zod 4.3.6 `z.string().url()` returns `true` for `javascript:alert(1)`, `http://169.254.169.254/latest` and `file:///etc/passwd`.
- Why it matters: The action is admin-only, so this isn't public SSRF. But one pasted link to a hostile page can redirect the server's `fetch` to internal addresses, or hang the function with a never-ending body (no `AbortSignal`, and `response.text()` reads it all). `saveBookmark` also stores `javascript:` URLs into `href`s (React 19 blocks execution, which is the only thing stopping it).
- Suggested direction: Restrict to `http(s)`, reject private/link-local IPs after DNS resolution, set a timeout and max body size, and limit redirects. Use the same scheme check in `saveBookmarkSchema`.
- Roast: The scraper will follow a redirect anywhere, like a tourist with no map and unlimited data.

### SEC-06 — Login rate limiting relies on an in-memory, production-only default
- Location: src/utils/auth.ts:7 (no `rateLimit` option); default from node_modules/better-auth/dist/context/create-context.mjs:145
- Evidence:
  ```
  enabled: options.rateLimit?.enabled ?? isProduction,
  storage: options.rateLimit?.storage || (options.secondaryStorage ? "secondary-storage" : "memory")
  ```
- Why it matters: On serverless hosting each instance has its own memory counter, so brute-force protection on `/api/auth/sign-in/email` is weak. The 100 req / 10 s window is also generous for a login endpoint.
- Suggested direction: Configure stricter per-path limits for sign-in/sign-up and a shared store (DB or Redis) if deployed serverless.
- Roast: The rate limiter has amnesia every cold start.

### SEC-07 — Upload action trusts whatever arrives
- Location: src/actions/upload.ts:21
- Evidence:
  ```
  const file = formData.get("file") as File;
  if (!file) {
  ...
  const arrayBuffer = await file.arrayBuffer();
  ```
- Why it matters: No MIME/extension allowlist and no size limit server-side (`accept="image/*"` is client-only). Admin-only, so the risk is mostly accidental huge uploads and Cloudinary quota burn.
- Suggested direction: Validate type and size on the server before buffering.
- Roast: `as File` is not a validation strategy, it's a wish.

### SEC-08 — Internal error messages forwarded to the client
- Location: src/actions/bookmarks.ts:181, :250
- Evidence:
  ```
  return { success: false, error: error instanceof Error ? error.message : "Failed to save bookmark" };
  ```
- Why it matters: DB constraint and driver errors (table/constraint names, upstream fetch errors) end up in toasts. Admin-only audience, so it's low impact, but it's the pattern that leaks once a public action copies it.
- Suggested direction: Log the full error server-side and return a fixed message per failure class.
- Roast: Toast notifications are not a log aggregator.

### SEC-09 — No security headers or CSP
- Location: next.config.ts:3
- Evidence:
  ```
  const nextConfig: NextConfig = {
    /* config options here */
    images: {
  ```
- Why it matters: No `headers()` config and no middleware/proxy, so no CSP, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy` or `Permissions-Policy`. The admin login page can be framed.
- Suggested direction: Add a baseline header set in `next.config.ts` `headers()`.
- Roast: The site runs in the default browser security posture, which mostly comes down to hoping nobody tries.

### PERF-01 — N+1 over HTTP on the home page
- Location: src/actions/sidebar.ts:47
- Evidence:
  ```
  const sectionsWithData = await Promise.all(sections.map(async (section) => {
    const categoriesWithItems = await Promise.all(section.categories.map(async (cat) => {
       const recentBookmarks = await db.query.bookmarks.findMany({
         where: eq(bookmarks.categoryId, cat.id),
         limit: query ? 20 : 4,
  ```
- Why it matters: With `neon-http` each query is a separate HTTPS request. 40 categories means 41 requests per home render (plus the sidebar's 2 and tabs' 1), all fired in parallel against Neon's connection limits. Search mode also filters in JS *after* the 20-row limit (sidebar.ts:99), so matches beyond row 20 are silently missed.
- Suggested direction: One windowed query (`ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY created_at DESC) <= 4`) joined to the extension tables, with search pushed into SQL. This is also the natural place to hook the planned full-text search.
- Roast: It's an N+1 where every N is a TLS handshake.

### PERF-02 — Entire lucide-react namespace shipped on every page
- Location: src/components/SidebarClient.tsx:7, :95
- Evidence:
  ```
  import * as LucideIcons from "lucide-react";
  ...
  const foundKey = Object.keys(icons).find(
    (key) => key.toLowerCase() === lowerName
  ```
- Why it matters: `SidebarClient` is `"use client"` and rendered by the root layout. Namespace import plus dynamic key lookup defeats tree-shaking, so every route's client bundle includes the full icon set. `Object.keys(...)` also scans it on every render of every category.
- Suggested direction: Keep a small explicit map of the icons the dashboard offers (it already hardcodes 8 at dashboard:624), or resolve the icon on the server and pass a component/SVG.
- Roast: All 1,500 icons come along for the ride, and the sidebar uses about twelve.

### PERF-03 — Waterfalls and duplicate fetches
- Location: src/app/page.tsx:10; src/components/SidebarSectionPage.tsx:16, :28, :77
- Evidence:
  ```
  const { success, data } = await getExplorePageData();
  const catResult = await getCategories();
  ```
- Why it matters: Home awaits the feed, *then* fetches categories, which the feed (and the layout's sidebar) already loaded. On category pages the resources query and the tags query only depend on `category.id`, yet they run sequentially. Each `await` is a full HTTP round trip.
- Suggested direction: Run independent queries with `Promise.all`, derive tabs from data already fetched, and wrap shared reads in `React.cache` so layout and page dedupe.
- Roast: Three queries standing in single file when they could walk in together.

### PERF-04 — No indexes on foreign keys or sort columns
- Location: migrations/0000_bumpy_steel_serpent.sql:74 (and whole file: zero `CREATE INDEX`)
- Evidence:
  ```
  CREATE TABLE "bookmarks" (
  	"id" text PRIMARY KEY NOT NULL,
  	"resource_type_id" text NOT NULL,
  	"category_id" text,
  	"created_at" timestamp DEFAULT now() NOT NULL,
  ```
- Why it matters: Every hot query filters or joins on `bookmarks.category_id`, orders by `bookmarks.created_at`, or joins `apps_and_tools/articles/markdown_posts.bookmark_id`, `tags.category_id`, `bookmark_tags.*`. Postgres doesn't auto-index FKs, so these become sequential scans as data grows.
- Suggested direction: Add composite `(category_id, created_at DESC)` on bookmarks, unique indexes on each extension's `bookmark_id` (which also fixes DES-02), and indexes on `tags.category_id` and `bookmark_tags(tag_id)`.
- Roast: Fine at 200 rows. Not fine at 20,000.

### PERF-05 — Stale pages after mutations
- Location: src/actions/bookmarks.ts:239; src/actions/markdown-posts.ts:54; src/actions/bookmarks.ts:316
- Evidence:
  ```
  revalidatePath("/admin/dashboard");
  const [cat] = await db.select().from(categories).where(eq(categories.id, categoryId));
  if (cat) {
      revalidatePath(`/${cat.slug}`);
  ```
- Why it matters: Adding or deleting a bookmark never revalidates `/` (the feed) or the root layout (sidebar counts from commit `23244d0`). On Next 16 without `cacheComponents`, pages that use no dynamic APIs are prerendered and served from cache, so the home feed and counts can lag until a structure change or redeploy. Confidence is Medium because I didn't run a build to confirm which routes are static.
- Suggested direction: Revalidate `/` and `revalidatePath("/", "layout")` (or use tags) on every bookmark/post mutation. Drop the unexplained `force-dynamic` on `/articles` (src/app/articles/page.tsx:3).
- Roast: The item count went in yesterday and the cache is still showing last Tuesday's numbers.

### PERF-06 — Unbounded queries
- Location: src/actions/sidebar.ts:139; src/actions/bookmarks.ts:259; src/components/SidebarSectionPage.tsx:28
- Evidence:
  ```
  const posts = await db
      .select({
          ...
          content: markdownPosts.content,
  ```
- Why it matters: `/prompts` loads every post's full body into the RSC payload, the dashboard loads every bookmark, and category pages load every bookmark in the category. None has a limit or pagination. `ilike '%q%'` with unescaped `%`/`_` can't use an index either.
- Suggested direction: Paginate (cursor on `created_at`), send excerpts instead of full content for list views, and move search to Postgres full-text (`tsvector` + GIN), which matches the Ctrl+K plan in claude.md.
- Roast: `SELECT *` with commitment issues: it never says when to stop.

### PERF-07 — Admin dashboard is client-rendered with client-side data loading
- Location: src/app/admin/dashboard/page.tsx:1, :139
- Evidence:
  ```
  const [sidebarRes, typesRes, itemsRes] = await Promise.all([
      getSidebarData(),
      getResourceTypes(),
      getAllBookmarks()
  ]);
  ```
- Why it matters: 1,237 lines of UI plus framer-motion ship to the browser, data arrives only after hydration (blank screen first, see UI-10), and every mutation calls `loadData()` to refetch everything, including the 4 seeding INSERTs.
- Suggested direction: Render the dashboard shell as a Server Component that fetches initial data and pass it to small client islands (forms, table actions). Refresh with `revalidatePath`/`router.refresh()` instead of full refetch.
- Roast: Every time you add a tag, it re-downloads the library, re-seeds the resource types, and recounts the sidebar.

### PERF-08 — Client components for static content; third-party texture
- Location: src/app/benchmarks/page.tsx:1; src/app/submit/page.tsx:1; src/app/admin/page.tsx:73
- Evidence:
  ```
  "use client";
  ...
  const categories = [
  ```
  ```
  <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 ..." />
  ```
- Why it matters: Fully static pages hydrate framer-motion just for fade-ins. The noise texture is a third-party request to a hobby domain on three components (also `ExploreHeader.tsx:55`, `PageHeader.tsx:26`).
- Suggested direction: Keep pages as Server Components and isolate animation into tiny client wrappers (or CSS). Self-host the noise SVG in `/public`.
- Roast: A static table of eight model names now has a JavaScript dependency.

### DES-01 — Deleting a non-empty category or section silently fails, and the UI says it worked
- Location: src/app/admin/dashboard/page.tsx:288; src/db/schema/content.ts:39; migrations/0000_bumpy_steel_serpent.sql:132; src/actions/sidebar.ts:323
- Evidence:
  ```
  categoryId: text("category_id")
    .references(() => categories.id),
  ```
  ```
  if (modalConfig.type === 'section') {
      await deleteSidebarSection(modalConfig.id);
      toast.success("Section deleted");
  ```
  ```
  } catch (error) {
      return { success: false, error: "Failed to delete section" };
  ```
- Why it matters: `bookmarks.category_id` is `ON DELETE NO ACTION`, so deleting any category that has bookmarks (or a section whose cascading categories do) throws a FK error. The action swallows it without logging, the dashboard ignores `success`, and the user sees a success toast. The modal even promises resources "may become uncategorized" (dashboard:278), which can't happen.
- Suggested direction: Decide the intended semantics (block with a clear message, `SET NULL`, or cascade/soft-delete), encode it in the FK, and have the UI branch on the returned `success`.
- Roast: The confirmation modal is the most confident liar in the codebase.

### DES-02 — The polymorphic model has no DB-level integrity
- Location: src/db/schema/content.ts:99; migrations/0000_bumpy_steel_serpent.sql:69; src/actions/bookmarks.ts:213, :218
- Evidence:
  ```
  }, (t) => ({
    pk: [t.bookmarkId, t.tagId],
  }));
  ```
  ```
  CREATE TABLE "bookmark_tags" (
  	"bookmark_id" text NOT NULL,
  	"tag_id" text NOT NULL
  );
  ```
- Why it matters: The `pk` array isn't a Drizzle `primaryKey()`, so no constraint exists, and `onConflictDoNothing()` (bookmarks.ts:213) can never conflict, so duplicate tag links are possible. Extension tables have no UNIQUE on `bookmark_id`, so a bookmark can have 0 or 2+ extension rows. The table is picked by resource-type slug string (`"article" || "articles"`, bookmarks.ts:218), so "Link", "Tool" and anything unknown all land in `apps_and_tools`, and the dashboard only offers `link`/`post` (dashboard:778, :792), so the `articles` table is unreachable from the UI. There's no uniqueness on URL, which is the root cause of the duplicate links claude.md item 2 complains about.
- Suggested direction: Use a real composite PK on `bookmark_tags`, add UNIQUE(`bookmark_id`) per extension, add a normalized-URL column with a unique index (enables duplicate warnings), and map resource type → extension table explicitly (enum or a `kind` column with a CHECK). Write the rationale down, since claude.md item 1 asks for it.
- Roast: "Polymorphic 1:1" here is a rule nobody wrote down and nothing enforces.

### DES-03 — Non-atomic multi-table writes
- Location: src/actions/bookmarks.ts:202; src/actions/markdown-posts.ts:26
- Evidence:
  ```
  await db.insert(bookmarks).values({
  ...
  for (const tagId of tagIds) {
    await db.insert(bookmarkTags).values({
  ```
- Why it matters: Bookmark row, N tag rows (one HTTP round trip each) and the extension row are separate statements. If the extension insert fails, an orphan bookmark remains and renders as "Untitled"/"Unknown Resource" everywhere. `createMarkdownPost`'s "get or create Post type" is also racy (two concurrent first posts both try the insert).
- Suggested direction: Use `db.batch([...])` (neon-http supports batched transactions) or switch to the WebSocket/pooled driver for real transactions. Insert tags in one multi-row statement.
- Roast: Atomicity is apparently optional.

### DES-04 — Public submission flow is broken by design
- Location: src/components/MarkdownSubmissionForm.tsx:14; src/actions/markdown-posts.ts:14; src/app/submit/page.tsx:99
- Evidence:
  ```
  const result = await createMarkdownPost(formData);
  ```
  ```
  if (!session || session.user.role !== "admin") return { success: false, error: "Unauthorized" };
  ```
  ```
  <button className="group relative inline-flex h-14 ... w-56">
    <span className="mr-2">Apply Now</span>
  ```
- Why it matters: `/submit` is linked from the sidebar as "Submit a tool", but every visitor submission returns "Unauthorized", and "Apply Now" (plus the benchmark card buttons at src/app/benchmarks/page.tsx:134) has no handler.
- Suggested direction: Either remove the public form or add a separate `submissions` table with a public, rate-limited, validated action and an admin review queue.
- Roast: A partnership program whose application form throws a 401.

### DES-05 — No data-access layer; the same flattening logic is copied four times
- Location: src/components/SidebarSectionPage.tsx:16; src/actions/bookmarks.ts:270; src/actions/sidebar.ts:66; src/actions/graph.ts:121
- Evidence:
  ```
  const category = await db.query.categories.findFirst({
      where: eq(categories.slug, categorySlug),
  ```
  ```
  if (b.appsAndTool) {
    title = b.appsAndTool.toolName;
    url = b.appsAndTool.url;
  } else if (b.article) {
  ```
- Why it matters: The "which extension holds the title/url" logic exists in four shapes (three JS if-chains, one SQL COALESCE), and they already disagree (graph links markdown to `markdownPost.id`, others to `bookmark.id`, graph.ts:129). Public reads live in `"use server"` files, so every helper is also an unauthenticated POST endpoint (`getGraphData` dumps the whole tree).
- Suggested direction: Create `src/server/queries/*` (marked `server-only`) for reads and one `toResourceDTO()` mapper. Keep `"use server"` files for mutations only.
- Roast: Four implementations of "get the title", and one of them already disagrees with the rest.

### DES-06 — Rendering decided by category slug; posts can't belong anywhere
- Location: src/components/ResourceFeed.tsx:121; src/components/SidebarSectionPage.tsx:104; src/app/admin/dashboard/page.tsx:399
- Evidence:
  ```
  if (res.categorySlug === "articles") {
    return (
      <ArticleCard
  ```
  ```
  type: r.categorySlug,
  ```
  ```
  // No categoryId needed for markdown posts as they go to /prompts
  ```
- Why it matters: An article saved under any category other than `articles` renders as a tool card, and a tool saved under `articles` renders as an article. The real `resource_type` is never selected. Dashboard posts never send `categoryId`, so they never appear on the home feed or category pages, even though both have MarkdownCard branches.
- Suggested direction: Select `resource_types.slug` (or an extension discriminator) in the query and switch on that. Let posts optionally carry a category.
- Roast: The card picker reads the category name instead of the bookmark's own type.

### DES-07 — Category slugs can shadow or collide with app routes
- Location: src/actions/sidebar.ts:293; scripts/seed-categories.ts:20
- Evidence:
  ```
  const { name, sectionId, iconUrl, iconName } = validated.data;
  const slug = slugify(name);
  ```
  ```
  name: "Prompts",
  slug: "prompts",
  ```
- Why it matters: `/[slug]` shares the root namespace with `/prompts`, `/admin`, `/submit`, `/benchmarks`, `/articles`, `/md`, `/api`. A category named "Prompts" (the seed script creates one) or "Admin" becomes unreachable at its own URL. Duplicate names hit the UNIQUE constraint and come back as a generic "Failed to create category".
- Suggested direction: Reserve static route names in validation (or move categories under `/c/[slug]`) and return a specific duplicate-slug error.
- Roast: Name a category "Admin" and its page is gone, because the route was already taken.

### DES-08 — Dead code, dead dependencies, dead column
- Location: src/components/NeuralGraph.tsx:1; src/actions/graph.ts:29; src/components/PageHeader.tsx:14; src/components/ToolCard.tsx:12; src/db/schema/content.ts:42
- Evidence:
  ```
  const NeuralGraph: React.FC<NeuralGraphProps> = ({ data }) => {
  ```
  ```
  deletedAt: timestamp("deleted_at"),
  ```
- Why it matters: None of NeuralGraph (265 lines), graph.ts (177), graph-config.ts, PageHeader or ToolCard is imported by a route. `d3-force`, `react-force-graph-2d` and `@types/d3-force` are installed only for them. `deleted_at` is filtered in one count query (sidebar.ts:209) but never written, because `deleteBookmark` hard-deletes (bookmarks.ts:314). Unused `whereClause` at sidebar.ts:50.
- Suggested direction: Decide graph yes/no. Either mount it or delete it with its deps. Either implement soft delete consistently or drop the column.
- Roast: The marquee "Neural Graph" feature in the docs is 440 lines that no route imports.

### DES-09 — Copy-pasted helpers, config and types
- Location: src/actions/sidebar.ts:12; src/actions/bookmarks.ts:21; src/actions/upload.ts:8; src/app/admin/dashboard/page.tsx:61
- Evidence:
  ```
  function slugify(text: string) {
    return text
      .toString()
      .toLowerCase()
  ```
- Why it matters: `slugify` is defined twice, `cloudinary.config` runs twice (bookmarks.ts:15, upload.ts:8), and the `Category`/`SidebarSection`/`Tag` interfaces are re-declared in the dashboard, SidebarClient (:20) and TagManager (:7) instead of being inferred from the schema (`typeof categories.$inferSelect`).
- Suggested direction: One `lib/slug.ts`, one `lib/cloudinary.ts`, and schema-inferred types.
- Roast: It's consistent, at least in how often things get pasted twice.

### DES-10 — Dashboard god component
- Location: src/app/admin/dashboard/page.tsx:84
- Evidence:
  ```
  export default function AdminDashboard() {
    const router = useRouter();
    const { data: session, isPending } = useSession();
  ```
- Why it matters: 1,237 lines, 20+ `useState` hooks, three forms, a table, a modal, upload and tag workflows in one file. Every keystroke re-renders the entire dashboard, and any change risks breaking an unrelated tab.
- Suggested direction: Split into `StructureTab`, `AddResourceForm`, `LibraryTable` and `CategoryForm`, each owning its own state.
- Roast: The whole CMS lives in one file.

### DES-11 — No error or loading boundaries; failures render as "empty"
- Location: src/app/page.tsx:12; (no `error.tsx`/`loading.tsx`/`not-found.tsx` in src/app)
- Evidence:
  ```
  const sections = success && data ? data : [];
  ```
  ```
  <p className="text-zinc-600 text-sm">No content structure found.</p>
  ```
- Why it matters: Every read returns `{success:false}` on error, and pages coerce that to `[]`. A Neon outage looks identical to an empty directory, and there's no retry UI. Errors thrown outside the try blocks hit Next's default error page with no styling.
- Suggested direction: Let read failures throw and add `error.tsx` (root plus admin) and `loading.tsx` for the feed and category segments.
- Roast: When the database is down, the site says your collection is empty.

### DES-12 — Weak typing and no env validation
- Location: src/actions/markdown-posts.ts:16; src/actions/upload.ts:34; src/app/admin/dashboard/page.tsx:148; src/db/drizzle.ts:4
- Evidence:
  ```
  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const content = formData.get("content") as string;
  const categoryId = formData.get("categoryId") as string | null;
  ```
- Why it matters: The markdown action has no zod and no length limits. `Promise<any>` for the Cloudinary result. `itemsRes.data as ResourceItem[]` asserts a `type` field the server never sends. Only `DATABASE_URL` is checked at startup, so a missing `BETTER_AUTH_URL` or Cloudinary key fails at runtime mid-request.
- Suggested direction: Apply zod to every action input and add one zod-validated `env.ts` imported by server modules.
- Roast: `as string` is a cast, and the input gets checked by nobody.

### DES-13 — No tests
- Location: package.json:5
- Evidence:
  ```
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint"
  ```
- Why it matters: The admin-role checks, the polymorphic insert path and delete semantics (DES-01) are exactly what tests would have caught.
- Suggested direction: Start with integration tests for each Server Action's auth gate and for save/delete bookmark against a Neon branch.
- Roast: Coverage: 0%.

### DES-14 — `.env.example` ignored by git and incomplete
- Location: .gitignore:34; .env.example
- Evidence:
  ```
  .env*
  ```
  `git check-ignore -v .env.example` → `.gitignore:34:.env*`. File lists `DATABASE_URL`, `BETTER_AUTH_SECRET`, `CLOUDINARY_*` only.
- Why it matters: The template never reaches the repo, and it's missing `BETTER_AUTH_URL` (src/utils/auth.ts:8) plus `ADMIN_EMAIL`/`ADMIN_PASSWORD` (scripts/seed-admin.ts:11). A fresh clone can't be configured.
- Suggested direction: Add `!.env.example` to `.gitignore` and complete the list.
- Roast: The setup instructions are gitignored.

### UI-01 — No mobile layout
- Location: src/app/layout.tsx:39; src/components/SidebarClient.tsx:114
- Evidence:
  ```
  <main className="flex-1 h-full relative overflow-y-auto no-scrollbar ..." style={{ marginLeft: 'var(--sidebar-width)' }}>
  ```
  ```
  className={`h-full bg-[#111111] flex flex-col py-5 fixed left-0 top-0 z-50 ...
    ${isCollapsed ? "w-20" : "w-64"}
  ```
- Why it matters: The sidebar is always fixed and expanded by default, and `main` is always offset by 256px. Zero responsive hide/show classes exist (`md:hidden` etc.: 0 matches). At 390px the content column is ~134px, so cards and the 6xl–9xl headings overflow. Collapse state isn't persisted, so it resets to expanded on every load.
- Suggested direction: Below `md`, hide the sidebar behind a drawer/top bar and drop the margin. Persist the collapse preference.
- Roast: On a phone, two-thirds of the screen is sidebar.

### UI-02 — Two visual systems in one app
- Location: src/app/admin/dashboard/page.tsx:468 vs src/app/page.tsx:35; src/components/SidebarClient.tsx:144
- Evidence:
  ```
  <h1 className="text-4xl md:text-5xl font-serif italic mb-2 tracking-tight">
  ```
  ```
  <h3 className="text-xl font-semibold text-white group-hover:text-zinc-300 transition-colors">
  ```
- Why it matters: The Oct 2026 redesign (SidebarClient, home, CategoryTabs, ResourceCard, ResourceFeed) uses zinc grays (66 usages), Inter semibold and compact 11–15px type. Everything older (admin, submit, benchmarks, prompts, md, MarkdownCard, ArticleCard) uses `white/NN` alpha grays (305 usages), serif italic headings, glow blobs and yellow/blue/purple accents. Navigating from Explore → Prompt Base → Submit changes typeface, gray scale, accent color and density.
- Suggested direction: Adopt the newer system as the baseline (see below) and migrate the older pages to it.
- Roast: Explore page and Submit page look like they were made by different people.

### UI-03 — Broken font tokens
- Location: src/app/globals.css:14; src/app/globals.css:28; src/app/layout.tsx:7
- Evidence:
  ```
  --font-sans: var(--font-inter);
  --font-mono: var(--font-geist-mono);
  ```
  ```
  font-family: 'Inter', sans-serif;
  ```
- Why it matters: Only Inter is loaded, so `--font-geist-mono` is undefined and all 14 `font-mono` usages (including the markdown editor textarea, dashboard:1070, and prompt badges) inherit Inter instead of monospace. No serif font is loaded, so 12 `font-serif` headings render in the OS default serif (Times New Roman on Windows). The body's literal `'Inter'` doesn't match next/font's hashed family name, so anything outside the `font-sans` wrapper (e.g. toasts) falls back to system sans unless Inter happens to be installed.
- Suggested direction: Load the mono (and serif, if kept) fonts via `next/font` with CSS variables, and drop the hardcoded body `font-family`.
- Roast: The admin title is set in Times New Roman, by accident.

### UI-04 — Page titles are missing or wildly inconsistent
- Location: src/components/SidebarSectionPage.tsx:87; src/app/md/[id]/page.tsx:21; src/components/MarkdownCard.tsx:30
- Evidence:
  ```
  return (
    <div className="min-h-full bg-black text-white">
      <div className="px-6 pb-12 pt-0">
        {resources.length === 0 ? (
  ```
  ```
  <ExploreHeader
    title="Neural Codex"
    subtitle="System entry log."
  ```
- Why it matters: 4 of 8 routes have no `<h1>` at all (`/`, `/[slug]`, `/prompts`, `/benchmarks`). The category page never shows the category's name, so the only clue is the sidebar highlight. Where an h1 exists it ranges from `text-4xl` to `text-9xl` with three font treatments. `/md/[id]` gives every post the same title, "Neural Codex", in a 9xl hero, then crams the actual post into the same fixed 350px scrolling card used in grids.
- Suggested direction: One `PageHeader` (name + optional subtitle + actions) on every route, and a real article layout for `/md/[id]` with the post title as the h1.
- Roast: The detail page gives a 9xl headline to the brand and a 350px scroll box to the post.

### UI-05 — Mixed card heights and four grid schemes
- Location: src/components/ResourceFeed.tsx:91; src/components/ArticleCard.tsx:25; src/components/MarkdownCard.tsx:30; src/components/ResourceCard.tsx:42; src/app/page.tsx:53; src/app/prompts/page.tsx:43
- Evidence:
  ```
  <div className="grid grid-cols-1 md:grid-cols-3 2xl:grid-cols-4 gap-5">
  ```
  ```
  className="group flex flex-col h-120 bg-[#050505] rounded-xl overflow-hidden border ..."
  ```
  ```
  <div className="group relative flex flex-col h-[350px] bg-[#080808] border border-white/10 rounded-2xl ..."
  ```
- Why it matters: A category grid can contain a borderless auto-height ResourceCard, a 480px bordered ArticleCard and a 350px bordered MarkdownCard side by side. Grids are `md:2 lg:4` (home), `md:3 2xl:4` (category), `md:2 lg:3 gap-6` (prompts, benchmarks), so the same card changes width between pages.
- Suggested direction: One card shell (ResourceCard's aspect-video pattern) with type-specific content slots, and one grid definition.
- Roast: Every row in the category grid is a different height.

### UI-06 — Color sprawl
- Location: src/components/SidebarClient.tsx:42; src/app/prompts/page.tsx:17; src/components/PromptSearch.tsx:41; src/components/MarkdownSubmissionForm.tsx:54
- Evidence:
  ```
  const ACCENT_COLORS = [
    { bg: "bg-amber-500/20", text: "text-amber-400", border: "border-amber-500/30" },
    { bg: "bg-emerald-500/20", text: "text-emerald-400", border: "border-emerald-500/30" },
  ```
- Why it matters: Accent usages by family: yellow 48, red 24, blue 20, purple 15, emerald 9, indigo 8, orange 7, amber 3, cyan 3, plus a 9-color hashed palette for sidebar icons. Input focus colors come in four flavors (yellow-200/30, yellow-400/50, blue-500/50, white/20). Page/panel backgrounds use seven near-blacks: `bg-black` (22), `#0A0A0A` (12), `#050505` (5 + `--background`), `#080808`, `#111111`, `#1a1a1a`, `#222222`. The `@theme` token `bg-background` is defined but unused.
- Suggested direction: One accent plus one destructive color, and three surface tokens defined in `@theme` (see baseline).
- Roast: Nine accent hues and four focus colors for one admin and some cards.

### UI-07 — No shared UI primitives
- Location: src/components/ResourceFeed.tsx:54; src/components/CategoryTabs.tsx:32
- Evidence:
  ```
  ? "bg-white text-zinc-950 font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.3)] border border-white"
  : "bg-zinc-900/90 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-white/[0.08] hover:border-white/20"
  ```
  (identical strings in both files)
- Why it matters: Buttons, inputs, badges and empty states are re-typed per page (inventory below). Every design tweak has to be made in up to nine places, which is how UI-02 happened.
- Suggested direction: `components/ui/{Button,Input,Pill,Card,Badge,EmptyState,PageHeader}.tsx`, then migrate call sites.
- Roast: The pill class string was copy-pasted letter for letter instead of becoming a component.

### UI-08 — Accessibility basics missing
- Location: src/app/admin/dashboard/page.tsx:496, :541; src/components/SidebarClient.tsx:120; src/components/MarkdownSubmissionForm.tsx:49
- Evidence:
  ```
  <button
    onClick={handleLogout}
    className="flex items-center gap-2 px-6 py-3 rounded-lg ..."
  >
    <LogOut className="w-3 h-3" />
  ```
  ```
  className="text-white/20 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
  ```
- Why it matters: 0 `aria-label`s in the codebase, so icon-only buttons (logout, sidebar collapse, trash, copy) are unnamed for screen readers. Delete buttons are invisible until mouse hover, so they're unusable on touch and keyboard. 18 `focus:outline-none` with 0 `focus-visible` replacements. `<label htmlFor="title">` with inputs that have no `id`. Many labels have no `htmlFor`. Tiny low-contrast text such as `text-[8px] text-white/30` (MarkdownCard.tsx:38) and `text-zinc-700` on black (page.tsx:89). Benchmarks and Submit have buttons that do nothing.
- Suggested direction: Add aria-labels, show actions on `focus-within`, add a visible focus ring token, associate labels, and keep body text ≥ zinc-500 / 12px.
- Roast: Keyboard users can't find the delete buttons, and with the current toasts that might be safer.

### UI-09 — Type and radius scale chaos
- Location: src/components/MarkdownCard.tsx:38; src/components/SidebarClient.tsx:176; src/app/admin/dashboard/page.tsx:763
- Evidence:
  ```
  <span className="px-1.5 py-0.5 rounded border border-white/10 text-[8px] font-mono ...">
  ```
  ```
  <div className="bg-[#0A0A0A] rounded-[22px] p-8 border border-white/5 h-full relative overflow-hidden group">
  ```
- Why it matters: Nine arbitrary sizes (`8, 9, 10, 11, 11.5, 12, 12.5, 13, 15px`; `text-[10px]` alone ×30) alongside 13 standard sizes. Radii: `rounded-xl` 36, `-full` 29, `-lg` 24, `-md` 13, `-2xl` 9, `rounded` 8, `-3xl` 4, plus `rounded-[22px]` and `rounded-[2rem]`.
- Suggested direction: Collapse to the baseline scale below.
- Roast: Nine font sizes between 8 and 15px, including 11.5 and 12.5.

### UI-10 — Inconsistent loading states and stale placeholder content
- Location: src/app/admin/dashboard/page.tsx:455; src/components/ArticleCard.tsx:59; src/app/submit/page.tsx:106; src/app/benchmarks/page.tsx:24
- Evidence:
  ```
  if (isPending || !session) return null;
  ```
  ```
  <Clock className="w-3 h-3" />5 MIN
  ```
  ```
  Limited slots available for Q1 2026
  ```
- Why it matters: The dashboard shows a blank screen while the session resolves, the login page shows a yellow spinner, and prompts shows a pulse skeleton. Three loading idioms, no `loading.tsx`. Every article claims a "5 MIN" read. The partnership CTA advertises a quarter that ended in March. Benchmarks rank "Claude 3.5 Sonnet" and "GPT-4o" as current.
- Suggested direction: Use one skeleton/spinner component, remove the fake metadata, and move benchmark content into the DB (or label it with a date).
- Roast: Every article takes exactly five minutes to read, apparently.

---

## UI design inventory
- **UI libraries / icon sets in use**: none (hand-rolled Tailwind v4). One icon set (lucide-react). Animation: framer-motion. Toasts: react-hot-toast.
- **Design tokens**: `globals.css` defines only `--background #050505`, `--foreground #ededed`, `--font-sans`, `--font-mono` (broken), `--sidebar-width`. No color, radius or spacing tokens.
- **Distinct colors used for the same role**:
  - Page/panel background (7): `bg-black` ×22, `#0A0A0A` ×12 (+1 lowercase), `#050505` ×5 (+`--background`), `#080808` ×3, `#111111` ×1 (sidebar), `#1a1a1a` ×2, `#222222` ×4 (active nav).
  - Gray text/border system (2): zinc scale ×66 (new design) vs `white/NN` alpha ×305 (old design); stray `gray-200` ×4 (dashboard button hovers).
  - Primary accent (≥4 competing): yellow ×48 (admin, submit, tags), blue ×20 (prompts, MarkdownCard, ToolCard, PageHeader), purple ×15 (ArticleCard, glows), white (new-design active pills).
  - Destructive: red ×24 (consistent-ish).
  - Focus ring/border (4): `yellow-200/30`, `yellow-400/50`, `blue-500/50` + `ring-blue-500/20`, `white/20`.
- **Font sizes / weights used for page titles**: `text-4xl font-serif italic` (admin login), `text-4xl md:text-5xl font-serif italic` (dashboard), `text-6xl md:text-8xl font-serif italic gradient` (submit), `text-6xl md:text-8xl lg:text-9xl font-bold` (ExploreHeader on /md), `text-5xl…8xl font-black` (PageHeader, unused). No h1 on `/`, `/[slug]`, `/prompts`, `/benchmarks`. Section headings: `text-xl font-semibold` (home), `text-2xl font-medium` (benchmarks), `text-xl/2xl font-serif italic` (dashboard), `text-[11px] uppercase` (sidebar).
- **Button implementations**:
  - Primary white block uppercase: dashboard:830, :1000, :1077 (rounded-xl py-4, hover gray-200); dashboard:692 (rounded-lg py-3 font-bold)
  - Primary white rounded with yellow hover: admin/page.tsx:147 (rounded-xl py-4), MarkdownSubmissionForm.tsx:84 (rounded-xl h-12), submit/page.tsx:99 (rounded-full h-14, no handler)
  - Secondary: dashboard:527 (`bg-white/10` rounded-lg py-2), TagManager.tsx:134, dashboard:498 (logout, bordered)
  - Ghost/danger: ConfirmationModal.tsx:69, :77
  - Pills/tabs: CategoryTabs.tsx:32, ResourceFeed.tsx:54 (duplicated), dashboard:476/:486 (segmented), dashboard:781/:795 (segmented, different padding), dashboard:641 (icon chips)
  - Icon buttons: SidebarClient.tsx:120, MarkdownCard.tsx:59, benchmarks/page.tsx:134 (no handler), dashboard:541/:740/:1206
- **Card implementations**: ResourceCard (borderless, aspect-video image), ArticleCard (bordered, h-120, purple badge), MarkdownCard (bordered, h-[350px], blue hover), ToolCard (unused), inline benchmark card (benchmarks:112), inline value-prop card (submit:69), dashboard panels (dashboard:510, :555, :763 with rounded-[22px] inside a gradient frame), login glass card (admin:83).
- **Table implementations**: one, dashboard:1115 (Library Registry).
- **Modal implementations**: one, ConfirmationModal.tsx.
- **Input implementations**: admin login (admin:123, icon-prefixed, py-4), dashboard section input (dashboard:524, bg-white/5 py-2), dashboard selects/inputs on `bg-black` (dashboard:573, :596), dashboard compact icon input (dashboard:617, rounded-lg text-xs), dashboard resource inputs (dashboard:823, py-3), MarkdownSubmissionForm (yellow focus, :54), TagManager search (:127), PromptSearch (blue ring, :41).
- **Badge implementations**: ArticleCard:44 (purple solid), ToolCard:36 (blue mono), MarkdownCard:38 ("MD", 8px), ExploreHeader:75, prompts:24 (pill), benchmarks:123/:127 (Apex/Superior), dashboard:1172 (yellow), dashboard:1177 (outline), TagManager:80.
- **Empty states**: page.tsx:89 (dashed, zinc), SidebarSectionPage.tsx:90 (solid border, heading + text), ResourceFeed.tsx:109 (dashed p-20), prompts:49 (dashed rounded-3xl, mono uppercase), dashboard:1140 (italic table row), dashboard:710 / TagManager:105/:160 (italic text).
- **Loading states**: Loader2 yellow spinner (admin:52), `return null` blank (dashboard:455), pulse skeleton (prompts:34), inline "Analyzing…/Saving…" button text (dashboard), toast.loading (dashboard:208).
- **Radius**: xl 36, full 29, lg 24, md 13, 2xl 9, default 8, 3xl 4, `[22px]` 1, `[2rem]` 1.
- **Shadows**: shadow-sm ×10, shadow-2xl ×7 (invisible on black), custom `[0_1px_3px…]` ×4, glow `[0_0_10px…]` ×1.

## Dashboard consistency matrix
All routes share the root layout + sidebar shell; none has its own segment layout. "Majority" = the newer zinc/Inter system used by the most-visited pages.

| Route | Layout shell | Header | Cards | Tables | Buttons | Spacing | Loading/Empty/Error | Deviations |
|-------|--------------|--------|-------|--------|---------|---------|---------------------|------------|
| `/` | Root + sidebar; `bg-black` | Sticky CategoryTabs; **no h1** | ResourceCard + MarkdownCard; grid md:2 lg:4 gap-5 | — | Pills (CategoryTabs) | px-6 py-8, space-y-16 | None / dashed zinc box / none (errors → empty) | MarkdownCard (old style) mixed into new grid |
| `/[slug]` (+ `/articles`) | Root + sidebar; `bg-black` | Sticky tag pills; **no h1, no category name** | ResourceCard + ArticleCard + MarkdownCard, 3 heights; grid md:3 2xl:4 gap-5 | — | Pills (copied from CategoryTabs) | px-6 pt-0 pb-12 | None / solid-border box *and* dashed box / none | Grid differs from home; ArticleCard purple/serif; `/articles` force-dynamic |
| `/prompts` | Root + sidebar; `bg-[#050505]` | Pill badge + paragraph; **no h1** | MarkdownCard; grid md:2 lg:3 gap-6 | — | Icon copy button | px-6 md:px-12, max-w-7xl | Pulse skeleton / dashed rounded-3xl mono / none | Blue accent, white-alpha grays, centered layout |
| `/md/[id]` | Root + sidebar; `bg-black` | ExploreHeader 50vh hero, h1 text-6xl→9xl "Neural Codex" | One MarkdownCard (h-[350px]) | — | Icon copy button | px-6 md:px-12 py-12, max-w-2xl | None / notFound() / none | Only page with a hero; title isn't the post title |
| `/benchmarks` | Root + sidebar; `bg-[#050505]`; **client page** | **No h1**; h2 text-2xl font-medium per group | Inline cards rounded-2xl `#0A0A0A` p-5; grid md:2 lg:3 gap-4 | — | Decorative round button (no handler) | px-8 md:px-12 py-12 | n/a (static) | 5 accent hues, framer-motion, white-alpha grays |
| `/submit` | Root + sidebar; `bg-black`; **client page** | h1 text-6xl/8xl serif italic gradient | Inline rounded-3xl cards; rounded-[2rem] CTA panel | — | White rounded-full (no handler); white rounded-xl submit | px-8 md:px-12 py-24, max-w-7xl | Button text "Submitting…" / — / toast | Yellow accent, serif, glow blobs, grid background |
| `/admin` | Root + sidebar; `bg-black` | h1 text-4xl serif italic | Glass card rounded-3xl | — | White rounded-xl py-4, yellow hover | centered, max-w-md | Yellow spinner / — / inline red box | Serif + yellow; external noise texture |
| `/admin/dashboard` | Root + sidebar; `bg-black`; **client page** | h1 text-4xl/5xl serif italic | Panels `#0A0A0A` rounded-2xl and rounded-[22px] | 1 table (dark, uppercase 10px headers) | 4 primary/secondary variants + 2 segmented controls + hover-only icon buttons | p-6 md:p-8, max-w-7xl | **Blank (null)** / italic text / toasts (incl. false success) | Serif, yellow, white-alpha grays; everything differs from majority |

## Proposed design baseline
Built from the newer system already in `SidebarClient.tsx`, `CategoryTabs.tsx`, `ResourceCard.tsx` and `app/page.tsx`.

- **Palette** (define in `@theme`):
  - `--color-bg`: `#000000` (`bg-black`, most used page background)
  - `--color-surface`: `#111111` (sidebar), `--color-surface-raised`: `#1a1a1a` (card placeholder/toggle), `--color-surface-active`: `#222222` (active nav)
  - Borders: `white/[0.06]` (dividers) and `white/10` (controls); hover `white/20`
  - Text: `white` (primary), `zinc-300` (secondary), `zinc-500` (muted/meta), `zinc-600` (labels only, ≥11px). Retire the `white/NN` text scale and anything below `zinc-600`.
  - One accent: `amber-400` / `amber-500/20` bg (already the first sidebar accent and closest to the yellow the admin uses). One destructive: `red-400` / `red-500/10`.
  - Retire `#050505`, `#0A0A0A`, `#080808`, blue/purple/indigo/emerald as UI accents, and the 9-color hashed sidebar palette (or keep it strictly for category icon badges).
- **Type scale** (Inter only; load a mono via `next/font` for code/markdown):
  - 11px uppercase tracking-[0.12em] — section labels / meta (sidebar headings)
  - 13px — body, card description, pills (`text-[13px]` already used)
  - 15px semibold — card title (ResourceCard)
  - 20px semibold (`text-xl`) — section heading (home category header)
  - 30px semibold (`text-3xl`) — page title h1 on every route
  - Drop `font-serif`, `italic` headings, and 8/9/10/11.5/12.5px sizes.
- **Spacing**: page gutter `px-6` (md: `px-8`), sticky bar `py-2.5`, section stack `space-y-14`, card grid `gap-5`, card internal `pt-3`. One grid: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4`.
- **Radius**: `rounded-xl` for cards, inputs, panels and images (most used, 36). `rounded-lg` for buttons and nav items (24). `rounded-full` for pills and avatars only. Retire `2xl`, `3xl`, `[22px]`, `[2rem]`.
- **Shadow**: none for surfaces (borders do the work on black); `shadow-sm` only on the active pill.
- **One component per job**:
  - Button: primary = active-pill style (white bg, zinc-950 text, rounded-lg); secondary = inactive-pill style (zinc-900/90, border white/8); ghost; danger (ConfirmationModal's red).
  - Pill/Tab: CategoryTabs pill (extract; reuse in ResourceFeed and dashboard tabs).
  - Card: ResourceCard shell with type slots (tool / article / markdown excerpt); markdown full view goes to `/md/[id]`, not a fixed-height card.
  - Input: `bg-zinc-900/90 border-white/10 rounded-xl px-4 py-2.5 text-[13px]`, focus `border-white/20` + visible `focus-visible:ring-2 ring-amber-400/40`.
  - Badge: dashboard:1177 outline style (`text-[11px] uppercase border-white/10 rounded-md`).
  - EmptyState: home's dashed box (page.tsx:89) with zinc-500 text.
  - PageHeader: new, simple h1 (30px) + zinc-500 subtitle + actions slot. Retire ExploreHeader and the old PageHeader.
  - Table: keep the dashboard table, restyled with the tokens above.
  - Modal: keep ConfirmationModal, restyled.

## What's actually good
- Every mutating Server Action re-checks session **and** `role === "admin"` server-side (e.g. src/actions/bookmarks.ts:57, src/actions/sidebar.ts:258, src/actions/upload.ts:16). Hiding the UI is not the only defense.
- zod validation on the bookmark/tag/section/category inputs (src/actions/bookmarks.ts:33-50, src/actions/sidebar.ts:22-32).
- The category page uses one aggregated query with `json_agg` for tags instead of N+1 (src/components/SidebarSectionPage.tsx:28-74), and sidebar counts are one `GROUP BY` (src/actions/sidebar.ts:203-210).
- No `dangerouslySetInnerHTML` anywhere. Markdown content renders as text, so stored content can't inject script.
- No `NEXT_PUBLIC_` secrets. Cloudinary/DB credentials are server-only. Admin seeding hashes through Better Auth's own `hashPassword` (scripts/seed-admin.ts:54).
- `next/image` with a tight `remotePatterns` (Cloudinary only), and Inter via `next/font`.
- Single module-level DB client, so there's no per-request client creation (src/db/drizzle.ts:8).
- The newer UI (SidebarClient, CategoryTabs, ResourceCard) is coherent and a good base to standardize on.

## Unverified suspicions
- **Static vs dynamic rendering (PERF-05)**: I believe `/` and `/[slug]` are prerendered/ISR-cached because nothing calls a dynamic API, so new bookmarks don't appear on `/` until something revalidates it. Confirm with `next build` route output, or by adding a bookmark and reloading `/`.
- **Live schema vs migrations (DES-01, DES-02, PERF-04)**: findings rely on `migrations/0000`/`0001`. If the DB was ever changed with `drizzle-kit push`, constraints may differ. Check `\d bookmarks` and `\d bookmark_tags` in Neon.
- **Advisory applicability (SEC-01/02)**: whether the image-optimizer RCEs apply depends on hosting (self-hosted vs Vercel) and Next's image config. I didn't verify the Better Auth OAuth-plugin advisories against this config.
- **Bundle size (PERF-02)**: I didn't measure the impact of `import * as LucideIcons` (no build allowed). Check with `next build` + bundle analyzer.
- **Next/image crash on non-Cloudinary icon URLs**: `createCategory` accepts any `iconUrl` string (src/actions/sidebar.ts:30), and `SidebarClient` renders it with `next/image` (src/components/SidebarClient.tsx:239). A non-Cloudinary URL would likely throw in the root layout and break every page. Today's UI only sets it from Cloudinary uploads, so this is unconfirmed.
- **Cookie cache lag (src/utils/auth.ts:17-20)**: a demoted or deleted admin likely keeps passing `getSession` role checks for up to 5 minutes from the signed cookie cache. Not tested.

## Questions for the owner
- Should anyone other than you ever have an account? If not, can sign-up be disabled outright (SEC-03)? --
no one other than me should have an account and i will only use the admin panel to make changes, the only setup that is being used is the admin login
- Is `/submit` meant to take public submissions (needs a review queue), or should the form be removed (DES-04)?
yes submit meant to take public submission and needs a review from admin , and i think currently there is also no safety guardrails if someone tried to mess with sumit input so we also need to fix that 
- What should deleting a non-empty category do: block, move bookmarks to "uncategorized", or delete them (DES-01)?
when deleting a non empty category there should be a modal confirming action whether to delete all or move to unsorted
- Should markdown posts belong to categories and show in the feed, or stay `/prompts`-only (DES-06)?
markdown should stay in /prompts only 
- Is the Neural Graph coming back, or can it and its two dependencies go (DES-08)?
no remove all neural graph and unused compoenent and code 
- Was `deleted_at` meant to become soft delete (DES-08)?
no there was no soft delete feature, so we are going to add soft delete so that we can have recylce bin 
- Where is this deployed (Vercel vs self-hosted)? That decides advisory priority and rate-limit storage (SEC-01, SEC-06).
it is deplyed on vercel 
- Was the DB built from `migrations/` or with `drizzle-kit push`?
db was build with drizzle kit push 
- Should Benchmarks stay hardcoded, or become data you edit from the dashboard?
benchmarks should be removed completely 
- For duplicate detection (claude.md #2): how strict should a match be? Exact URL, normalized (strip `www`, trailing slash, `utm_*`), or same domain?  - duplicates should be removed when url is exact 
