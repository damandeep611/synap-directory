# Phase: obsidian theme, faster navigation, animated home search

**One session, one phase.** Read this whole file before writing any code. Do every step in order, then do the checks at the end and commit once.

Owner-reported problems this phase fixes (on the deployed Vercel site):
1. From a category page, clicking **Home** shows nothing for 2–3 seconds, so the owner clicks again.
2. Home search takes about a second with almost no feedback, and the results look like a plain article list.
3. The theme feels warm. It should be a cool, dark "obsidian" (not pitch black), built around `#16181B`.

---

## 0. Rules for this session

- Work on the current branch. Use `bun` / `bunx` only.
- **Never run database commands or any SQL that writes** (`db:*` scripts, `psql`, Neon console). Where this file says 🧑 **OWNER STEP**, stop, print the exact commands for the owner, and continue with the next code step. Read-only checks are fine.
- **Do not change** `src/db/schema/`, migrations, auth (`src/utils/auth*.ts`, `src/proxy.ts`, `src/app/api/auth/`), or the visibility rule: bookmark reads go through `src/lib/queries/*` or `src/lib/search.ts`, which hide `pro` bookmarks unless the viewer is `pro` or `admin`.
- Every server action or API route that changes data must still call `requireAdmin()` first. This phase should not add any.
- **No hex colours in components.** After step 1, every colour in `src/components/**` and `src/app/**/*.tsx` is a CSS variable from `globals.css` (or `currentColor` / `transparent` / `white/[x]` alpha overlays that already exist).
- Never branch on a kind's slug. Use `hasContent`.
- Do not add features that are not in this file. If something is unclear, stop and ask the owner one short question.

## Reference

| What | Where |
|---|---|
| Home, idle state | `public/mockups/home-idle.png` |
| Home, searching (bar moved up, skeleton cards) | `public/mockups/home-searching.png` |
| Home, results (small thumbnail + "why" text) | `public/mockups/home-results.png` |
| Exact sizes, colours, timings of all three states (interactive mockup source) | `docs/mockup-source/home-search.dc.html` |
| Old vs new colour tokens | `docs/mockup-source/palette.dc.html` |

The `.dc.html` files are reference only (inline styles, a small JS state machine). Read them for values; don't copy their markup patterns into React.

Files you will touch: `src/app/globals.css`, `src/app/(site)/page.tsx` (moves), `src/components/search/HomeSearch.tsx`, `src/lib/search.ts`, `src/lib/queries/home.ts`, `src/components/admin/CategoryInspector.tsx`, plus every component listed in step 1.3. New files: `src/app/(site)/(home)/page.tsx`, `src/app/(site)/(home)/loading.tsx`, `src/components/search/SearchResultCard.tsx`, `src/components/search/SearchResultsSkeleton.tsx`.

---

## Step 1 — Obsidian theme

### 1.1 Replace the token block in `src/app/globals.css`

Replace the `/* surfaces */`, `/* text */`, `/* accents */` and `/* category colours */` groups at the top of `:root` with exactly this (keep the radius group and the shadcn mappings below it unchanged):

```css
  /* surfaces (cool blue-grey "obsidian") */
  --bg-app: #111316;        /* sidebar + page behind the panel */
  --bg-panel: #16181b;      /* main content panel */
  --bg-card: #1c1f23;
  --bg-card-hover: #21242a;
  --bg-raised: #1f2226;     /* search box, raised panels */
  --bg-hover: #23262b;
  --bg-chip: #272a30;
  --bg-avatar: #2a2e34;
  --bg-inset: #14161a;
  --bg-sunken: #1a1d21;     /* sidebar search button, dialog footers */
  --bg-popover: #15171a;    /* dropdown / popover menus */
  --bg-dialog: #1d2024;
  --bg-overlay: rgba(20, 22, 26, 0.9); /* floating buttons on thumbnails */
  --border: rgba(255, 255, 255, 0.065);
  --border-strong: rgba(255, 255, 255, 0.12);

  /* text */
  --text-1: #eef0f3;
  --text-nav: #e6e8ec;      /* sidebar labels */
  --text-soft: #d0d3d9;     /* secondary labels in menus and tables */
  --text-body: #c5c9d0;     /* body text on cards, "why" text */
  --text-2: #aab0ba;
  --text-3: #9298a3;
  --text-4: #7f8692;

  /* accents */
  --accent: #8b8cf8;
  --accent-text: #c4c4f9;
  --accent-hover: #e0e0fd;
  --accent-soft: rgba(139, 140, 248, 0.12);
  --accent-border: rgba(139, 140, 248, 0.32);
  --warn: #e9b35f;
  --warn-text: #f3d9ab;
  --danger: #f19a9a;
  --danger-text: #f5c2c2;
  --success: #6fcf9a;

  /* category colours (toned down, less warm) */
  --cat-rose: #d993ad;
  --cat-sky: #74bde0;
  --cat-green: #72c59a;
  --cat-amber: #d9b46a;
  --cat-violet: #a99cf3;
  --cat-orange: #dba06c;
  --cat-blue: #7fa6f5;
  --cat-gray: #9298a3;
  --cat-prompt: #b097f2;    /* prompts icon in sidebar and palette */
```

Also in `globals.css`: the `:focus-visible` rule keeps the accent ring; `body` keeps `background-color: var(--bg-app)`.

### 1.2 Category colours stored in the database

Category colours are saved as hex in `categories.color`, so the old values are still in the database.

- In `src/components/admin/CategoryInspector.tsx` (the 8-colour list, lines ~39–46), change each `hex` to the new value from 1.1 (`#d993ad`, `#74bde0`, `#72c59a`, `#d9b46a`, `#a99cf3`, `#dba06c`, `#7fa6f5`, `#9298a3`).
- 🧑 **OWNER STEP** — print this for the owner to run in the Neon SQL editor against the database the deployed site uses. Do not run it yourself.

```sql
UPDATE categories SET color = '#d993ad' WHERE lower(color) = '#e58fb0';
UPDATE categories SET color = '#74bde0' WHERE lower(color) = '#6cc0e5';
UPDATE categories SET color = '#72c59a' WHERE lower(color) = '#6fcf9a';
UPDATE categories SET color = '#d9b46a' WHERE lower(color) = '#e5b85a';
UPDATE categories SET color = '#dba06c' WHERE lower(color) = '#e9a15f';
UPDATE categories SET color = '#9298a3' WHERE lower(color) = '#9a9aa3';
```

### 1.3 Remove every hard-coded hex from components

Find them with: `grep -rnE "#[0-9a-fA-F]{6}\b" src --include=*.tsx --include=*.ts`. Replace with this table. Tailwind arbitrary values become `text-[var(--text-soft)]`, `bg-[var(--bg-popover)]` and so on.

| Old hex | Replace with | Where it is now (approx.) |
|---|---|---|
| `#d4d4d8` | `var(--text-soft)` | CategoryCommandPopover, ManageBulkBar, ManageTable, ManageView, BookmarkCard, BookmarkList, LibraryView, CommandPalette, SidebarContent, SidebarTree |
| `#e8e8eb` | `var(--text-nav)` | same files as above, mostly the sidebar |
| `#c8c8cd` | `var(--text-body)` | HomeSearch, ManageTable |
| `#b8b8bf` | `var(--text-2)` | any |
| `#9a9aa3` | `var(--text-3)` | any |
| `#f2f2f3` | `var(--text-1)` | SidebarContent avatar list |
| `#141416` | `var(--bg-app)` (SVG `stroke` → `stroke="var(--bg-app)"` or `currentColor` with a text colour class) | AppShell, SidebarContent logo, LoginForm logo + spinner |
| `rgba(20,20,22,0.25)` | `color-mix(in srgb, var(--bg-app) 25%, transparent)` | LoginForm spinner |
| `#252529` | `var(--bg-card-hover)` | HomeSearch, DetailModal |
| `#1c1c1f` | `var(--bg-sunken)` | SidebarContent, DetailModal footer, CommandPalette footer |
| `#19191c` | `var(--bg-popover)` | BookmarkCard menu, LibraryView menu |
| `#18181b` (with `/85`, `/90`) | `var(--bg-overlay)` | BookmarkCard hover buttons |
| `#2c2c31` | `var(--bg-avatar)` | SidebarContent avatars |
| `#e0e0fd` | `var(--accent-hover)` | HomeSearch link hover |
| `#f3d9ab`, `#e8d5b5` | `var(--warn-text)` | ManageView warning bar |
| `#f5c2c2` | `var(--danger-text)` | LoginForm / error text |
| `#b097f2` | `var(--cat-prompt)` | SidebarContent, CommandPalette |
| `#e58fb0` `#6cc0e5` `#6fcf9a` `#e5b85a` `#e9a15f` `#a99cf3` `#7fa6f5` | the matching `var(--cat-*)` | HomeSearch example queries, CategoryInspector `token` already uses vars |
| `#2a2f45` + `#9db7f7` | bg `color-mix(in srgb, var(--cat-blue) 16%, var(--bg-panel))`, fg `var(--cat-blue)` | DetailModal monogram, SidebarContent |
| `#1f3a2e` + `#6fcf9a` | same pattern with `var(--cat-green)` | SidebarContent |
| `#35283a` + `#e58fb0` | same pattern with `var(--cat-rose)` | SidebarContent |
| `#382f1f` + `#e5b85a` | same pattern with `var(--cat-amber)` | SidebarContent |

`CategoryInspector.tsx` keeps its 8 `hex` values (they are what gets saved to the database). That is the only file allowed to contain hex colours.

**Check:** the grep above returns only `CategoryInspector.tsx` lines. Then run `bun run dev`, open `/`, `/library`, a category page, `/prompts`, `/login`, and with admin `/manage` and `/taxonomy`. Nothing should look broken or keep a warm grey.

---

## Step 2 — Make navigation to Home instant

**Cause:** `/` is the only main page without a `loading.tsx`. Without one, Next.js cannot prefetch it and keeps showing the old page until the server finishes all the home queries, so the click looks ignored.

### 2.1 Move the home page into a route group with its own loading state

- Move `src/app/(site)/page.tsx` to `src/app/(site)/(home)/page.tsx`. The URL stays `/`. Don't put `loading.tsx` directly in `(site)/`: it would also wrap `/manage`, `/taxonomy` and `/suggest`.
- Create `src/app/(site)/(home)/loading.tsx`: a server component showing the idle home skeleton. Copy the layout of `HomeSearch`'s idle state: top-right bar placeholder, hero (badge, heading, subtitle as `animate-pulse` blocks using `var(--bg-chip)` / `var(--bg-card)`), the search box frame (real border and radius, empty), then 4 "recently added" card skeletons and 4 category card skeletons. Use the same pattern as `src/app/(site)/library/loading.tsx`.
- Check `git grep -n "(site)/page"` for any import paths that pointed to the old file and fix them.

### 2.2 Fewer home queries

In `src/lib/queries/home.ts`, merge the bookmark count and the tag count into **one** query (two `count(...)` columns via sub-selects in one `db.execute(sql\`...\`)` or one select), keeping the visibility condition on both. The result type `HomeData` does not change.

### 2.3 Start the keyword search at the same time as the Gemini call

In `src/lib/search.ts`, `hybridSearch()` builds `keywordPromise` but Drizzle queries are lazy: nothing runs until they're awaited, so the keyword query currently waits for the Gemini embedding. Call `.execute()` on the keyword query so it starts immediately, for example:

```ts
const keywordPromise = db.select({ id: bookmarks.id }) /* …same chain… */ .limit(30).execute();
```

Do the same for the vector query after the embedding arrives. Behaviour and result shape stay the same.

### 2.4 Add the thumbnail to search results

The new result card needs the image. In `src/lib/search.ts`:
- add `imageUrl: string | null;` to `HybridSearchItem`
- add `imageUrl: bookmarks.imageUrl` to the hydrate `select` and to the pushed item.

---

## Step 3 — Home search runs in the browser (no page reload)

Today, pressing Enter does `router.push("/?q=…")`, which re-renders the whole server page (all the home queries again, plus the search) before anything changes on screen. Change `src/components/search/HomeSearch.tsx` so the search runs client-side through the existing `GET /api/search?mode=hybrid&q=…&scope=…` route (it already applies visibility and rate limiting).

### 3.1 State

Keep one state machine in `HomeSearch`:

```ts
type Stage = "idle" | "searching" | "results" | "error";
const [stage, setStage] = useState<Stage>(initialResult ? "results" : "idle");
const [result, setResult] = useState<HybridSearchResult | null>(initialResult);
const [activeQuery, setActiveQuery] = useState(initialResult ? initialQuery : ""); // the query the results belong to
```

`page.tsx` keeps its server-side `hybridSearch` for a **direct load** of `/?q=…` (shared links still render results on first paint). Client searches never navigate.

### 3.2 Running a search

`runSearch(q, scope)`:
1. Trim `q`. If empty, call `clearSearch()` and return.
2. Abort the previous request (`AbortController` in a ref) and set `stage = "searching"`, `activeQuery = q`.
3. Update the URL without a Next navigation: `window.history.pushState(null, "", "/?" + params)` (params: `q`, plus `scope` when set). Next 16 keeps `useSearchParams` in sync with this.
4. `fetch("/api/search?mode=hybrid&…", { signal })`. Keep a **minimum skeleton time of 450 ms** (`Promise.all([fetchPromise, wait(450)])`) so very fast responses don't flash.
5. On success: `setResult(json)`, `setStage("results")`.
6. On `429`: `stage = "error"` with the message "Too many searches. Wait a moment and try again." On any other failure: "Search failed. Try again." Ignore `AbortError`.

`clearSearch()`: abort, `setResult(null)`, `setStage("idle")`, `setQuery("")`, `setScope("")`, `window.history.pushState(null, "", "/")`.

**Back / forward:** read `useSearchParams()`. In an effect, when the URL's `q` differs from `activeQuery` (the user pressed Back or Forward), run `runSearch(urlQ, urlScope)` without pushing a new history entry (pass a `push: false` option), or `clearSearch` without pushing when `q` is gone. Use a ref so this effect doesn't fire for changes `runSearch` made itself.

Wire it up:
- the form submit, every example chip and the category dropdown (when a query exists) call `runSearch`
- the "Clear search" button calls `clearSearch`
- remove `useTransition` / `router.push` for search; keep `router.push` only for opening prompts (`/prompts?p=…`).

### 3.3 AI explanation

The explain effect currently depends on `initialResult` / `initialQuery`. Point it at `result` and `activeQuery` instead, and only start it when `stage === "results"`. Everything else (PRO switch, localStorage key, streaming parser, `whyById`, summary panel) stays as it is.

---

## Step 4 — The animation (use `motion`, already installed: `import { motion, AnimatePresence, useReducedMotion } from "motion/react"`)

Match `docs/mockup-source/home-search.dc.html` and the three PNGs. One easing for everything: `const EASE = [0.2, 0.8, 0.2, 1] as const;`.

"Compact" means `stage !== "idle"`.

1. **Hero (badge, h1, subtitle) and example chips:** each wrapped in `<AnimatePresence initial={false}>`. When compact, they leave with `exit={{ opacity: 0, height: 0, y: -16, scale: 0.98 }}`, `transition={{ duration: 0.46, ease: EASE }}` (chips 0.4 s). They come back on clear with the reverse. Use `overflow: hidden` on the wrappers so height can animate.
2. **Search form:** `<motion.form layout transition={{ layout: { duration: 0.46, ease: EASE } }}>` so it glides up as the hero collapses. When compact:
   - max width goes from 760 px to 1080 px (the results grid width)
   - top margin 30 px → 14 px, padding `14px 12px 12px 18px` → `10px 10px 10px 16px`
   - the border becomes `var(--accent-border)`.
   - the input text goes from 16 px to 15 px.
3. **Searching indicator inside the form:** while `stage === "searching"`, a 2 px line at the top inside edge of the form (inset 16 px left and right, `overflow: hidden`) with a 40 %-wide gradient `transparent → var(--accent) → transparent` sliding left to right forever (`animate={{ x: ["-100%", "250%"] }}`, 1.1 s, `repeat: Infinity`). The hint text on the right of the controls row reads `Searching {data.bookmarkCount} bookmarks…` while searching, `↵ to search again` on results, `↵ to search` when idle.
4. **Skeleton** (`SearchResultsSkeleton`, step 6) fades in (`opacity 0 → 1`, 0.3 s) while searching.
5. **Results:** header row and "devbin's take" panel fade/rise in. Each card: `initial={{ opacity: 0, y: 10, scale: 0.985 }}`, `animate={{ opacity: 1, y: 0, scale: 1 }}`, `transition={{ duration: 0.42, ease: EASE, delay: 0.06 + index * 0.055 }}`. Key each card by `item.id` and the grid by `activeQuery`, so a new search re-runs the stagger.
6. **Idle sections** (Recently added, Browse) render only when `stage === "idle"`, fading in with 0.3 s.
7. **Reduced motion:** if `useReducedMotion()` is true, use `duration: 0`, no `y`/`scale`, no stagger, and a static (non-moving) searching line.

---

## Step 5 — `SearchResultCard` (`src/components/search/SearchResultCard.tsx`)

A client component replacing the list rows in `HomeSearch`. Props: `item: HybridSearchItem`, `why: string | null`, `index: number`, `onOpen(item)`. Values from `home-results.png` and the mockup source:

- **Grid** (in `HomeSearch`): `grid grid-cols-1 md:grid-cols-2 gap-3`, inside the same `max-w-[1080px] mx-auto` column as the compact search bar.
- **Card:** `<article>` horizontal flex, `gap-3.5 p-3 rounded-[14px] min-h-[126px] bg-[var(--bg-card)] border border-[var(--border)]`; hover `bg-[var(--bg-card-hover)] border-[var(--border-strong)] -translate-y-0.5` (200 ms). The whole card is clickable (`onOpen`), same behaviour as today: a site opens in a new tab with the click beacon; a prompt (`item.hasContent` or no URL) goes to `/prompts?p=<id>`. Use a real `<button>` or `<a>` covering the card for the click, so it's keyboard accessible.
- **Thumbnail:** left, fixed `w-[104px] h-[78px]` (`w-[84px] h-[63px]` under `sm`), `rounded-[9px]`, `shrink-0`. Reuse `Thumbnail` from `src/components/library/Thumbnail.tsx` with a size wrapper (add a `widthClass` / `className` prop if needed; don't change its behaviour elsewhere). It already falls back to the sketch placeholder when there's no image.
- **Right column** (flex col, `gap-[5px]`, `min-w-0`):
  1. Title row: title `text-[14.5px] font-medium text-[var(--text-1)] truncate`, then a PRO badge when `item.visibility === "pro"` (same style as today), then the hover actions pushed right: details (`Info`, links to `/library?b=<id>` or `/prompts?p=<id>`) and open site (`ExternalLink`, only when there's a URL and `!hasContent`), 26 px square icon buttons, `opacity-0 group-hover:opacity-100 focus-within:opacity-100`, with `aria-label`s.
  2. `{kindName} · {domain}` in `text-[12.5px] text-[var(--text-3)]`.
  3. Body text: when the AI explanation is on and `why` exists, show `why`; otherwise `item.description`. `text-[13.5px] leading-[1.5] text-[var(--text-body)] line-clamp-3`.
  4. Category path at the bottom (`mt-auto pt-1.5`): `DynamicIcon` of `item.categoryIcon` (12 px, coloured `item.categoryColor`) + `item.categoryBreadcrumb` with ` › ` between levels (replace the ` / ` from the breadcrumb), `text-[12px] text-[var(--text-3)]`.
- **Results header** above the grid: `{n} matches` (`text-[15px] font-semibold`), `keyword + semantic` or `keyword only` when `degraded`, and on the right a "Clear search" ghost button with an `X` icon.
- **Empty result:** keep the existing "No matches" box. **Error stage:** the same box with the error message from 3.2 and a "Try again" button that re-runs the last query.

## Step 6 — `SearchResultsSkeleton` (`src/components/search/SearchResultsSkeleton.tsx`)

Shown while `stage === "searching"` (see `home-searching.png`):
- a header placeholder (150 px and 110 px bars)
- when the AI explanation is on and the viewer can use it: a "devbin's take" panel with its real label and two shimmering lines (92 % and 74 % width)
- 6 cards with exactly the `SearchResultCard` frame (same padding, radius, `min-h`, thumbnail size), each with a thumbnail block and 4 bars (46 %, 92 %, 78 %, 38 % width). Card opacity steps down slightly: `1 - i * 0.1`.
- Shimmer: add to `globals.css`

```css
@keyframes shimmer { 0% { background-position: -460px 0; } 100% { background-position: 460px 0; } }
.skeleton {
  background: linear-gradient(90deg, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.09) 120px, rgba(255,255,255,0.045) 240px);
  background-size: 920px 100%;
  animation: shimmer 1.3s linear infinite;
}
```

(The existing `prefers-reduced-motion` rule in `globals.css` already stops it.)
- `aria-busy="true"` and `aria-label="Searching"` on the section.

---

## Step 7 — Checks and commit

1. `bun run lint`, `bunx tsc --noEmit`, `bun run build` — fix every error and warning you introduced.
2. `bun run dev` and check by hand:
   - [ ] Clicking Home from a category page shows the home skeleton immediately, then the page.
   - [ ] Submitting a search: hero collapses, bar glides up, the line runs across it, skeleton cards show, then cards rise in one after another. No full page reload (the sidebar doesn't flash, the Network tab shows only `/api/search`).
   - [ ] The URL shows `?q=…`. Reloading that URL renders results straight away. Back returns to the previous search or to the idle home; Forward goes forward again.
   - [ ] "Clear search" animates back to the idle home and the URL becomes `/`.
   - [ ] Result cards show thumbnail, title, kind · domain, why text (AI on) or description (AI off), category path; hover shows the two icon buttons; PRO badge on pro items (signed in as admin).
   - [ ] Signed out, no `pro` bookmarks appear in results.
   - [ ] The phone width (390 px) works: one column, smaller thumbnail, no horizontal scroll.
   - [ ] With "Reduce motion" turned on in the OS, nothing slides.
   - [ ] `grep -rnE "#[0-9a-fA-F]{6}\b" src --include=*.tsx --include=*.ts` only lists `CategoryInspector.tsx`.
3. Commit: `feat: obsidian theme, instant home navigation, animated home search`.
4. Print the 🧑 OWNER STEP from 1.2 again at the end, plus: "Deploy, then check in the Vercel dashboard (Project → Settings → Functions → Region) that the function region is the same as, or next to, the Neon database region. A region mismatch adds latency to every query."

## Done when

- Every box in step 7 is ticked.
- Lint, type check and build pass.
- One commit with the message above.

## Not in this phase

Light mode, changes to the library or category page layout, new search filters, changes to the AI prompt or model, schema changes, sign-up or payments.
