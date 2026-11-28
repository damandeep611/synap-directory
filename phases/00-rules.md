# devbin — build rules (read every session)

The build plan for rebuilding this repo (previously "SynapDirectory") into **devbin**: a curated library of developer tools, libraries, repos, models, articles and prompts, with AI search.

Every product and design decision has already been made. If something seems to need a decision that these files do not cover, **stop and ask the owner**. Do not invent features.

## The plan files

| File | Contains |
|---|---|
| `phases/00-rules.md` | This file: work rules, project facts, design tokens, glossary, folder structure, out-of-scope list. **Read every session.** |
| `phases/part-a.md` | Part A, Foundation: Phase 0 Setup · 1 Database & import · 2 Shell & sidebar · 3 Sign-in |
| `phases/part-b.md` | Part B, The product: Phase 4 Library · 5 Prompts · 6 Quick-add · 7 Manage · 8 Taxonomy |
| `phases/part-c.md` | Part C, Search & finish: Phase 9 ⌘K palette · 10 Suggest a link · 11 AI search & home · 12 AI explanation · 13 Polish & switch-over |
| `phases/appendix.md` | A: schema code · B: import rules · C: rate limiting · D: AI explanation prompt. Read only the sections your phase points to. |
| `PROGRESS.md` (repo root) | Status of every phase, deviations from the plan, known issues. **Read every session; update at the end of every phase.** |

---

## How to work (read first)

1. **One phase per session.** Start each phase in a fresh agent session. At the start, read only: this file, `PROGRESS.md`, and your phase's section in the part file (plus any appendix sections it mentions). Do not read the other phases.
2. Work **in order**. Do not start a phase until the previous one is committed and marked done in `PROGRESS.md`.
3. At the start of a phase, also look at the mockup images it lists (`public/mockups/*.png`) and read the matching source in `docs/mockup-source/` for exact sizes and colours.
4. Do every numbered step. Do not skip steps or merge phases.
5. At the end of every phase, run **all** of these and fix every error before committing:
   ```bash
   bun run lint
   bunx tsc --noEmit
   bun run build
   ```
6. Then go through the phase's **Done when** checklist. Every item must be true.
7. **Update `PROGRESS.md`** (format is in that file), then commit on branch `rebuild` with the commit message given in the phase. One commit per phase (extra fix-up commits are fine). Include `PROGRESS.md` in the commit.
8. Steps marked **🧑 OWNER STEP** must be done by the human owner. Stop, tell the owner exactly what to do (copy the text), and wait for confirmation.
9. **The owner runs every database command. You never do.** You write and fix the scripts; when a step needs one of `bun run db:generate`, `db:migrate`, `db:reset`, `db:seed`, `db:import`, `db:embed`, `db:thumbnails`, or any other script or SQL that writes to the database, stop with a 🧑 OWNER STEP listing the exact commands in order. Wait for the owner to paste the output, check it, then continue. You **may** run read-only checks yourself (for example `bun scripts/verify-import.ts`, `bun run db:studio`).
10. **The schema is final** (Appendix A, applied in Phase 1). If you believe a phase needs a schema change, stop and ask the owner; never edit `src/db/schema/` or generate a migration on your own.
11. All write scripts call `assertNotLiveDb()` (`scripts/lib/guard.ts`). Never remove or bypass that guard.
12. **Never** commit `.env`. Never print secrets in logs.
13. Use `bun` for everything (`bun add`, `bunx`, `bun run`). Do not use npm, yarn or pnpm.
14. Next.js 16 notes: route `params` and `searchParams` are **Promises** (`const { slug } = await params`). The file that used to be `middleware.ts` is called `proxy.ts` in Next 16. If unsure about a Next 16 API, read the docs in `node_modules/next/dist/docs/` or https://nextjs.org/docs before writing code.
15. Security rule for every phase: **every server action or API route that changes data must call `requireAdmin()` first**, and every query that reads bookmarks must go through the query helpers that apply the visibility filter (`src/lib/queries/`, Phase 2). The UI hiding a button is never enough.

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

---

## Not in scope (do NOT build)

Public sign-up, payments, the Pro plan purchase flow, light mode, browser extension, multiple users' collections, comments, analytics dashboards, redirects from old URLs, star counts from GitHub. If the owner asks for these later, they will get their own plan.

---
