# SynapDirectory — Codebase Guide (OLD prototype)

> **⚠️ This file describes the OLD prototype that is being replaced by devbin.**
> Do **not** follow its patterns, folder layout, data model or "common tasks" — the rebuild changes all of them. Follow `phases/` and `PROGRESS.md` instead.
> Use this file only to understand the old code while deleting it (Phase 2) and to avoid repeating the bugs in §9. Phase 13 replaces this file with a description of the new app.

A single-page reference for how this repo works, so you don't need to re-read the source to get oriented.
Last updated: 2026-11-27 (at commit `23244d0`, "category item count added").

---

## 1. What the app is

SynapDirectory (branded inside the UI as "Neural Codex") is a **curated directory of dev/AI resources**: tools, articles and markdown "prompts". It is a dark-themed site with a sidebar.

- **Public visitors** browse it: Explore feed, category pages, Prompt Base, Benchmarks.
- **One admin** (seeded from `.env`) logs in at `/admin` and manages everything from `/admin/dashboard`: sections, categories, tags and resources.
- Adding a link is semi-automatic. The admin pastes a URL, the server scrapes OG metadata with cheerio, re-hosts the preview image on Cloudinary, and the admin reviews the result and saves it.

---

## 2. Tech stack

| Concern | Tech |
|---|---|
| Framework | Next.js **16** (App Router, React **19**, Server Components + Server Actions) |
| Language | TypeScript (path alias `@/*` → `src/*`) |
| Package manager / runtime for scripts | **Bun** (`bun.lock`) |
| DB | PostgreSQL on **Neon** (serverless HTTP driver) |
| ORM / migrations | **Drizzle ORM** + drizzle-kit (`./migrations`) |
| Auth | **better-auth** (email/password + `admin` plugin, role-based) |
| Images | **Cloudinary** (folder `synap_directory/…`); `next.config.ts` whitelists `res.cloudinary.com` |
| Scraping | **cheerio** (OG tags) |
| Validation | **zod** v4 |
| Styling | **Tailwind CSS v4** (`@import "tailwindcss"` in `globals.css`, no tailwind.config) |
| Animation / icons / toasts | framer-motion, lucide-react, react-hot-toast |
| Graph viz (currently unused) | react-force-graph-2d + d3-force |

---

## 3. Running it

```bash
bun install
bun dev                       # next dev → http://localhost:3000
bun run build && bun start
bun run lint
```

### Environment variables (`.env`)

```
DATABASE_URL=              # Neon postgres URL (required; src/db/drizzle.ts throws without it)
BETTER_AUTH_URL=           # e.g. http://localhost:3000
BETTER_AUTH_SECRET=        # 32+ chars
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
ADMIN_EMAIL=               # used only by the seed/delete scripts
ADMIN_PASSWORD=            # used only by the seed script
```

### DB and migrations

`package.json` has no db scripts, so run drizzle-kit directly:

```bash
bunx drizzle-kit generate     # create SQL migration from src/db/schema → ./migrations
bunx drizzle-kit migrate      # apply migrations
bunx drizzle-kit push         # (alternative) push schema directly
bunx drizzle-kit studio       # browse DB
```

Existing migrations: `0000_bumpy_steel_serpent` (all tables) and `0001_magenta_genesis` (adds `categories.icon_name`).

### Scripts (`scripts/`)

| Script | What it does |
|---|---|
| `bun scripts/seed-admin.ts` | Creates the admin user (`role: "admin"`) plus a credential account with a password hashed by better-auth, from `ADMIN_EMAIL`/`ADMIN_PASSWORD`. If the user exists, it only promotes them to admin. |
| `bun scripts/delete-admin.ts` | Deletes that user and its sessions and accounts. |
| `bun scripts/seed-categories.ts` | **Stale.** Inserts "Apps & Tools / Articles / Prompts" as *categories* with no section. These names come from before the schema was refactored (they are really resource types now). Don't run it. |

There's also `auth.md`, a longer write-up of the better-auth admin setup.

---

## 4. Directory map

```
src/
├── app/
│   ├── layout.tsx              Root layout: <Sidebar/> (server) + <main> offset by CSS var --sidebar-width, Toaster
│   ├── globals.css             Tailwind v4 import, CSS vars, .no-scrollbar / .custom-scrollbar
│   ├── page.tsx                "/"  Explore feed (server component)
│   ├── [slug]/page.tsx         "/:slug" category page → <SidebarSectionPage categorySlug=slug/>
│   ├── articles/page.tsx       "/articles" same as [slug] with slug "articles" (force-dynamic)
│   ├── prompts/page.tsx        "/prompts?q=" Prompt Base: every markdown post, searchable
│   ├── md/[id]/page.tsx        "/md/:bookmarkId" single markdown post
│   ├── benchmarks/page.tsx     "/benchmarks" STATIC hardcoded content (client component)
│   ├── submit/page.tsx         "/submit" marketing "partner with us" page + MarkdownSubmissionForm
│   ├── admin/page.tsx          "/admin" login form (client, better-auth signIn.email)
│   ├── admin/dashboard/page.tsx "/admin/dashboard" the whole CMS, ~1240 lines, client component
│   └── api/auth/[...all]/route.ts  better-auth handler (GET/POST)
├── actions/                    "use server" Server Actions = the entire backend API
│   ├── sidebar.ts              explore/sidebar/prompts reads; section/category CRUD; resource types
│   ├── bookmarks.ts            tags, URL metadata scraping, save/list/delete bookmarks
│   ├── markdown-posts.ts       create/get markdown posts
│   ├── upload.ts               upload an image file to Cloudinary
│   └── graph.ts                builds node/link data for NeuralGraph (unused)
├── components/                 (see §7)
├── db/
│   ├── drizzle.ts              `db` = drizzle(neon-http, { schema })
│   └── schema/{auth,content,index}.ts
└── utils/
    ├── auth.ts                 server betterAuth() config
    ├── auth-client.ts          client: authClient, signIn, signOut, useSession
    └── graph-config.ts         colors/sizes for graph node types
public/design/*.png             UI reference screenshots (design mocks, not used by the app)
GEMINI.md                       older AI-context doc (partly outdated)
```

There is **no `middleware.ts`** and there are **no API routes** besides auth. All data access goes through server components that call `db` directly, or through server actions.

---

## 5. Data model (`src/db/schema/content.ts`)

```
sidebar_sections (id, title, slug UNIQUE, sort_order, created_at)
   │ 1..n  (categories.section_id → ON DELETE CASCADE)
   ▼
categories (id, name, slug UNIQUE, section_id?, icon_url?, icon_name?, created_at)
   │ 1..n                          │ 1..n (ON DELETE CASCADE)
   ▼                               ▼
bookmarks                        tags (id, category_id, name, slug, created_at)   ← tags are scoped per category
 (id, resource_type_id → resource_types,
  category_id? → categories  [ON DELETE no action!],
  created_at, deleted_at?)
   │ 1..1 extension row, chosen by resource type (all ON DELETE CASCADE from bookmark):
   ├── apps_and_tools (id, bookmark_id, url, tool_name, description?, image_url?)
   ├── articles       (id, bookmark_id, url, title, description?, image_url?)
   └── markdown_posts (id, bookmark_id, title, description, content)
   │ n..n
   ▼
bookmark_tags (bookmark_id, tag_id)  — junction, cascades from both sides

resource_types (id, name, slug UNIQUE)  — "Link", "Article", "Tool", "Post"
```

How to think about it:
- A **bookmark** is the generic "item". Its actual content lives in exactly one extension table. Readers find it by checking `appsAndTool` → `article` → `markdownPost` in that order, or with SQL `COALESCE` across the three in `SidebarSectionPage`.
- **Which extension table gets written** depends on the resource type slug (in `saveBookmark`): `article`/`articles` → `articles`; anything else (`link`, `tool`) → `apps_and_tools`. `post` goes through `createMarkdownPost` → `markdown_posts`.
- **Sections** are the sidebar headers ("Discover", "Tech", …). **Categories** are the clickable sidebar items, and each one is a page at `/{category.slug}`.
- All IDs are `text`, generated with `crypto.randomUUID()` in app code. Slugs come from a local `slugify()`, which is duplicated in `bookmarks.ts` and `sidebar.ts`.
- `categories.icon_name` is a lucide icon name such as `cpu` or `layout-grid`. `SidebarClient.getDynamicIcon` resolves it at runtime (exact match, then PascalCase, then case-insensitive). `icon_url` is an uploaded Cloudinary image that can be used instead.

Auth tables (`src/db/schema/auth.ts`) are the standard better-auth `user / session / account / verification`, plus `user.role` (default `"user"`) and `session.impersonatedBy` for the admin plugin.

---

## 6. Request / data flows

### Auth
- `src/utils/auth.ts`: `betterAuth({ drizzleAdapter(pg), emailAndPassword, cookieCache 5 min, admin({ adminRoles: ["admin"] }) })`.
- Client login (`/admin`): `signIn.email({ email, password })`, then `router.push("/admin/dashboard")`.
- **Guarding:** every *mutating or admin* server action starts with
  ```ts
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") return { success: false, error: "Unauthorized" };
  ```
  The dashboard page itself is guarded **only on the client** (`useSession` + redirect). The server actions are the real protection.
- No public sign-up UI. The admin is created by `seed-admin.ts`.

### Server action conventions
- Return shape is always `{ success: true, data? } | { success: false, error: string }`. They don't throw.
- Inputs are validated with zod `safeParse`. The error returned is `issues[0].message`.
- After a write they call `revalidatePath("/")`, `"/admin/dashboard"`, `"/prompts"` and/or `/${category.slug}`.

### Public reads
| Page | Data source |
|---|---|
| Layout sidebar | `Sidebar` (server) → `getSidebarData()`: sections (sorted by `sortOrder`, `createdAt`) with categories (by name), plus per-category bookmark **counts** (ignores `deleted_at IS NOT NULL`) and `totalCount` → `SidebarClient` |
| `/` | `getExplorePageData()` (each section → each category → **latest 4** bookmarks, flattened to `{id,title,description,imageUrl,url,date,type:'tool'|'article'|'markdown',content}`) + `getCategories()` for the top `CategoryTabs` |
| `/:slug` | `SidebarSectionPage`: one SQL query with left joins to all 3 extension tables plus tags, `COALESCE` for the fields, `json_agg` for tags, then the category's tags → `ResourceFeed` (client-side multi-tag AND filter) |
| `/prompts?q=` | `getPromptsData(q)`: every markdown post (any category or none), `ILIKE` on title/description. `PromptSearch` updates `?q=` |
| `/md/:id` | `getMarkdownPostById(bookmarkId)` → `MarkdownCard` inside `ExploreHeader` |

Card choice in `ResourceFeed.renderCard`: category slug `"articles"` → `ArticleCard`; has `content` → `MarkdownCard`; otherwise `ResourceCard`. Note that the **category slug** decides the card, not the resource type.

### Admin dashboard (`/admin/dashboard`, single big client component)
Two tabs, `activeTab: "structure" | "resources"`.
- **Structure:** create/delete sections (`createSidebarSection`, `deleteSidebarSection`) and categories (`createCategory` with optional lucide `iconName` or uploaded icon via `uploadImage`; `deleteCategory`). Deletes go through `ConfirmationModal`.
- **Resources:** on load it calls `getSidebarData()`, `getResourceTypes()` and `getAllBookmarks()`.
  1. Pick a resource type (`link` / `article` / `tool` / `post`).
  2. For links: enter URL → **Analyze** → `fetchUrlMetadata` (fetch with browser-like headers → cheerio reads `og:title`/`title`, `og:description`/`description`, `og:image`/`twitter:image`/icon → uploads the image to Cloudinary `synap_directory/`) → `step: "preview"`, where the fields can be edited. If analysis fails it still goes to preview so the details can be entered by hand.
  3. Pick a category. Its tags load via `getTags`. `TagManager` lets you select tags or create one (`createTag`, which dedupes by slug within the category).
  4. Save → `saveBookmark` (bookmark + tag links + extension row). For a `post` → `createMarkdownPost(FormData)` **with no category**, so posts made this way only show on `/prompts`.
  5. The resource list is `getAllBookmarks()`. Delete → `deleteBookmark` (a **hard** delete that cascades to the extension and tags).

---

## 7. Components (`src/components`)

| Component | Kind | Used by | Purpose |
|---|---|---|---|
| `Sidebar` | server | layout | fetches sidebar data → `SidebarClient` |
| `SidebarClient` | client | Sidebar | collapsible nav (sets `--sidebar-width` on `<html>`). Static items: Explore (with total count), Benchmarks, Prompt Base. Then sections/categories with counts, dynamic lucide icons and hashed accent colors. Footer links `/submit` and `/admin` |
| `CategoryTabs` | client | `/` | horizontal category pill bar |
| `SidebarSectionPage` | server | `/[slug]`, `/articles` | category page data + render |
| `ResourceFeed` | client | SidebarSectionPage | sticky tag filter + animated grid |
| `ResourceCard` | server-safe | feed, home | default link/tool card |
| `ArticleCard` | server-safe | feed | article card |
| `MarkdownCard` | client | home, feed, prompts, md | markdown post card with copy-to-clipboard |
| `PromptSearch` | client | prompts | debounced `?q=` search input |
| `MarkdownSubmissionForm` | client | `/submit` | form → `createMarkdownPost` (**admin-only action**, see gotchas) |
| `TagManager` | client | dashboard | search/select/create tags |
| `ConfirmationModal` | client | dashboard | delete confirmation |
| `ExploreHeader` | client | `/md/[id]` | parallax hero with bg image |
| `NeuralGraph` | client | **unused** | force-directed graph of root→sections→categories→bookmarks→tags (data from `actions/graph.ts`) |
| `PageHeader`, `ToolCard` | — | **unused** | leftovers |

---

## 8. Styling conventions

- Dark only: `bg-black` / `#050505` / `#0A0A0A` / `#111111` (sidebar), white text with `/opacity` variants, `border-white/10`-style borders.
- Inter font via `next/font` (`--font-inter`). Serif italic is used for display headings (`font-serif italic`) on admin, submit and similar pages.
- Accent colors: yellow-200 on admin and submit; per-category hashed accents in the sidebar.
- Layout: the sidebar is `fixed`, and `<main>` uses `margin-left: var(--sidebar-width)` (256px, or 80px when collapsed).
- Utility classes in `globals.css`: `.no-scrollbar`, `.custom-scrollbar`.

---

## 9. Known gotchas / tech debt

1. **`bookmark_tags` has no primary key in the DB.** The `pk: [...]` in the schema's table callback is not a real `primaryKey()` call, and migration 0000 creates no PK. So `onConflictDoNothing()` in `saveBookmark` never fires, and duplicate rows are possible.
2. **Deleting a category that still has bookmarks fails**: `bookmarks.category_id` is `ON DELETE no action`. The same applies to deleting a section, because it cascades to categories. The action just returns a generic "Failed to delete" error.
3. **`/submit`'s markdown form can't work for the public**: `createMarkdownPost` requires an admin session.
4. **`getResourceTypes()` writes on every read.** It upserts the defaults Link/Article/Tool/Post each time it's called.
5. **`deleted_at` (soft delete) is half-implemented.** Only the sidebar counts filter on it. Nothing sets it, and `deleteBookmark` hard-deletes.
6. **Explore search is unused.** `getExplorePageData(query)` supports filtering in memory, but `/` never passes a query.
7. **`/md/[id]` uses `/gradients/explore-bg.avif`**, which is deleted in the current working tree (`public/gradients/` removed).
8. Card type comes from the category slug (`"articles"`), not from `resourceType`.
9. `/articles` is a static route that shadows `[slug]` for that slug. It behaves the same, but adds `force-dynamic`.
10. The dashboard is protected only client-side. The server actions are protected, so data is safe, but the page shell renders before the redirect.
11. `fetchUrlMetadata` fetches any URL server-side, with no SSRF/private-IP guard. It is admin-only.
12. `/benchmarks` content is hardcoded in the page file, not stored in the DB.
13. `GEMINI.md` and `README.md` are partly stale. Treat this file as the current reference.

---

## 10. Common tasks — where to go

| I want to… | Edit |
|---|---|
| Add a table / column | `src/db/schema/content.ts` → `bunx drizzle-kit generate` → `migrate` |
| Add a new resource kind (e.g. "video") | add extension table + relation in schema; branch in `saveBookmark` (`actions/bookmarks.ts`); add to the `with:` + flatten logic in `getExplorePageData`, `getAllBookmarks`, `graph.ts`; add `COALESCE` fields in `SidebarSectionPage`; card in `ResourceFeed.renderCard` |
| Change sidebar nav / static links | `src/components/SidebarClient.tsx` (`mainItems`) |
| Change home feed (items per category, etc.) | `getExplorePageData` in `src/actions/sidebar.ts` (`limit: 4`) + `src/app/page.tsx` |
| Change category page | `src/components/SidebarSectionPage.tsx` / `ResourceFeed.tsx` |
| Add an admin-only mutation | new `"use server"` function in `src/actions/*`, copy the session/role guard, return `{success,…}`, `revalidatePath` |
| Change metadata scraping | `fetchUrlMetadata` in `src/actions/bookmarks.ts` |
| Auth config | `src/utils/auth.ts` (server), `src/utils/auth-client.ts` (client) |
| Theme / global CSS | `src/app/globals.css`, `src/app/layout.tsx` |
