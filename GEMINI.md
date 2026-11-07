# Project Context: SynapDirectory

> Updated 2026-11-07 after the audit fixes (see `AUDIT.md` for findings and `claude-work.md` for what changed).

## Overview
**SynapDirectory** is a dark-themed personal directory and knowledge base ("Neural Codex") for AI and dev tooling. One polymorphic `bookmarks` table backs three content formats: **links/tools** (`apps_and_tools`), **articles** (`articles`) and **prompts / markdown posts** (`markdown_posts`, shown only on `/prompts`). A single admin curates everything from `/admin/dashboard`. Visitors can browse, and can **submit** links or prompts that wait for admin review.

### Key capabilities
- **Taxonomy**: Sidebar Sections → Categories → Links. Tags are scoped per category, with instant client-side multi-tag (AND) filtering on category pages.
- **Explore** (`/`): category tabs + the 4 newest links of every category (one query).
- **Prompt Base** (`/prompts`): paginated (30/page), searchable prompts with one-click copy. The full prompt is at `/md/[id]`.
- **Submit** (`/submit`): public form for a link or prompt, with validation, a honeypot, rate limiting (5/hour per IP) and duplicate checks. Submissions go to a review queue.
- **Admin dashboard**: Resources (add link/article/prompt, URL scraping, duplicate warning, Library with Unsorted filter and move-to-category), Structure (sections and categories; deleting a non-empty one asks "move to Unsorted" or "move to Recycle Bin"), Submissions (approve/reject), Recycle Bin (restore, delete forever, empty).
- **Removed**: Benchmarks page, Neural Graph, duplicate `/articles` route, partnership marketing block.

## Tech Stack
- **Next.js 16.4.5** (App Router), **React 19.3.1**, TypeScript strict
- **Bun** (package manager + `bun test`)
- **Neon Postgres** via `drizzle-orm/neon-http` **0.45.4** (multi-statement writes use `db.batch`, which is one transaction)
- **Better Auth 1.7.18**: email/password, **sign-up disabled**, admin plugin, DB-backed rate limiting (5 sign-in attempts/min), 60 s cookie cache
- **zod 4.6** for every action input and for env validation
- **Tailwind CSS v4** with design tokens in `globals.css`. No animation library (framer-motion removed).
- **lucide-react** (icons imported by name only), **react-hot-toast**, **Cloudinary**, **Cheerio**
- Fonts: Inter (sans) + Geist Mono (mono) via `next/font`

## Folder map
| Path | Purpose |
|------|---------|
| `src/app/` | Routes. Root `layout.tsx` (sidebar + main), `error.tsx`, `not-found.tsx`, `loading.tsx`. |
| `src/app/admin/` | `page.tsx` (server, redirects admins) + `LoginForm.tsx`. `dashboard/page.tsx` (server, role-gated) + `_components/*` client islands. |
| `src/app/submit/` | Public submit page + `SubmitForm.tsx`. |
| `src/actions/` | `"use server"` **mutations only**: `bookmarks.ts`, `structure.ts`, `markdown-posts.ts`, `submissions.ts`, `upload.ts`. Every admin action calls `getAdminSession()`. `submitResource` is the only public one. |
| `src/server/` | `server-only` modules: `env.ts` (zod env), `auth.ts` (Better Auth), `guard.ts` (`getAdminSession`), `cloudinary.ts`, `safe-fetch.ts` (SSRF-safe scraper fetch), `revalidate.ts`, `links.ts` / `posts.ts` (shared insert logic), `bookmark-helpers.ts` (resource types, duplicate lookup). |
| `src/server/queries/` | **All reads**. `public.ts` (sidebar, explore feed, category page, prompts), `admin.ts` (library, recycle bin, submissions, counts), `resource-sql.ts` (the one place that flattens the polymorphic model). |
| `src/lib/` | Pure, client-safe helpers: `url.ts`, `slug.ts`, `icons.ts`, `submission-schema.ts`, `types.ts`, `cn.ts`, `auth-client.ts`. |
| `src/components/ui/` | Design-system primitives: `Button`/`IconButton`, `Field`/`Input`/`Textarea`/`Select`, `Pill`, `Badge`, `EmptyState`, `PageHeader`, `Modal`. |
| `src/components/` | `Sidebar` + `SidebarClient` (mobile drawer, collapse), `CategoryTabs`, `ResourceFeed`, `ResourceCard`, `PromptCard`, `PromptSearch`, `CopyButton`. |
| `src/db/` | `drizzle.ts` (single client) and `schema/` (`auth.ts`, `content.ts`). |
| `scripts/` | `prepare-db.ts` (one-time duplicate cleanup before push), `seed-admin.ts`, `delete-admin.ts`. |
| `tests/` | `bun test` unit tests for URL/SSRF checks, slugs, submission validation, icons. |
| `migrations/` | Historical only. The DB is managed with `drizzle-kit push`. |

## Route map
| URL | File | Render | Auth | Data |
|-----|------|--------|------|------|
| *(layout)* | `app/layout.tsx` → `Sidebar` | Server + client sidebar | No | `getSidebarData()` (2 queries in parallel, cached per request) |
| `/` | `app/page.tsx` | Static, revalidated on change | No | `getSidebarData()` (shared) + `getExploreFeed()` (1 windowed query) |
| `/[slug]` | `app/[slug]/page.tsx` | On-demand, cached, revalidated on change | No | `getCategoryPage(slug)` (3 queries in parallel) |
| `/prompts` | `app/prompts/page.tsx` | Dynamic (search params) | No | `getPrompts(q, page)` |
| `/md/[id]` | `app/md/[id]/page.tsx` | Cached | No | `getPrompt(id)` |
| `/submit` | `app/submit/page.tsx` | Static | No | `submitResource()` action |
| `/admin` | `app/admin/page.tsx` | Dynamic | Redirects admins to the dashboard | Better Auth sign-in |
| `/admin/dashboard?tab=` | `app/admin/dashboard/page.tsx` | Dynamic | **Server-side admin role check** | tabs: `resources` (`page`, `filter=unsorted`), `structure`, `submissions`, `bin` |
| `/api/auth/*` | `app/api/auth/[...all]/route.ts` | Route handler | Better Auth | sign-up disabled |

## Data model (`src/db/schema/content.ts`)
- `resource_types` (`tool`, `article`, `post`, legacy `link`)
- `sidebar_sections` → `categories` (cascade). Category slugs can't use reserved route names.
- `bookmarks`: `category_id` nullable (**NULL = Unsorted**, FK `ON DELETE SET NULL`), `deleted_at` (**soft delete = recycle bin**). Indexes on `(category_id, created_at)`, `created_at`, `deleted_at`.
- Extensions `apps_and_tools` / `articles` / `markdown_posts`: **UNIQUE(bookmark_id)**. Tools and articles also have **UNIQUE(url)** (exact-match duplicate protection).
- `tags` (UNIQUE `(category_id, slug)`), `bookmark_tags` (**composite PK**, index on `tag_id`)
- `submissions` (`kind` link|prompt, `status` pending|approved|rejected, salted `ip_hash`)
- Auth: `user` (+ `role`, `banned`, `ban_reason`, `ban_expires`), `session`, `account`, `verification`, `rate_limit`

## Auth flow
1. The admin account is created with `bun run seed:admin`. Public sign-up is disabled.
2. `/admin` → `signIn.email` → Better Auth (rate limited in the DB: 5 attempts/min per IP).
3. `/admin` and `/admin/dashboard` check `role === "admin"` **on the server** before rendering.
4. Every admin Server Action re-checks with `getAdminSession()`.

## Key flows
- **Add link**: URL → `fetchUrlMetadata` (exact-URL duplicate check first; then a safe fetch: http(s) only, public IPs only, 8 s timeout, 2 MB cap; OG image → Cloudinary) → `saveBookmark` → `insertLink` (duplicate + category + tag ownership checks, one batch transaction) → `revalidateSite()`.
- **Delete category/section**: dialog → `deleteCategory(id, "unsort" | "trash")`. Its bookmarks are unsorted or trashed and the category is deleted, all in one transaction.
- **Public submission**: `submitResource` (zod + honeypot + rate limit + duplicate checks) → `submissions` → admin approves (links need a category) → `insertLink` / `insertPost`.
- **Caching**: public pages are static/cached. Every mutation calls `revalidatePath("/", "layout")`, so the feed, category pages and sidebar counts are never stale.

## External services
Neon Postgres, Cloudinary (the only `next/image` remote host), arbitrary sites fetched by the admin scraper, Google Fonts via `next/font` (self-hosted at build).

## Environment variables
`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (validated at boot in `src/server/env.ts`). Scripts also use `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Template: `.env.example` (now committed).

## Commands
`bun dev` · `bun run build` · `bun test` · `bun run typecheck` · `bun run lint` · `bun run db:prepare [--apply]` · `bun run db:push` · `bun run seed:admin`

## Theme & design
Baseline from the Oct 2026 redesign: black page, `surface` (#111) panels, zinc grays, one amber accent, red for destructive actions. Inter at 11/13/15/20/30px. `rounded-xl` for cards and inputs, `rounded-lg` for buttons, `rounded-full` for pills. One component per job in `components/ui`. Mobile: the sidebar becomes a drawer behind a top bar.
