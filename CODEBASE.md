# devbin — Codebase Guide

## Folder Structure

```
src/
  app/
    (site)/                     # Routes inside the sidebar + panel shell
      layout.tsx                # AppShell + Sidebar + QuickAddProvider + CommandPalette
      page.tsx                  # "/" Home + hybrid AI search + streamed explanation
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
    search/                     # HomeSearch, CommandPalette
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
scripts/                        # Guarded DB maintenance, seeding, embedding, and thumbnail scripts
```

## Data Model

- **`kinds`**: What an item is (Tool, Website, Library, Repo, Model, Space, Article, Video, Prompt). Code never branches on a kind's `slug`; it uses `hasContent` (prompts vs. link bookmarks) and `urlPattern` (auto-detection).
- **`categories`**: Tree up to 3 levels deep (`parentId`, `path`, `depth`, `scope` = `library` | `prompts`, `icon`, `color`, `sortOrder`).
- **`bookmarks`**: Saved items with `kindId`, optional `categoryId`, `visibility` (`public` | `pro`), `embedding` (`vector(768)`), `search_tsv` (generated `tsvector`), `clickCount`, `pinnedAt`, `content` (prompts), and `notes`.
- **`tags` & `bookmark_tags`**: Global lowercase singular hyphenated tags.
- **`suggestions`**: Visitor-submitted URLs (`pending` | `approved` | `rejected`) with hashed IP rate limiting.
- **`rate_limits`**: Fixed-window counters in Postgres.

## Rules & Conventions

1. **Visibility rule:** Every bookmark read goes through `src/lib/queries/*` (and `src/lib/search.ts`), which filter `visibility = 'public'` unless `viewer.canSeePro` is true (`pro` or `admin`).
2. **Admin mutations:** Every mutating server action and admin API route calls `requireAdmin()` first. Public writes (`click`, `recordCopy`, `createSuggestion`) are IP rate-limited via `src/lib/rate-limit.ts`.
3. **Database safety:** All write scripts in `scripts/` call `assertNotLiveDb()` (`scripts/lib/guard.ts`) to prevent accidental writes to `LIVE_DATABASE_URL`.
