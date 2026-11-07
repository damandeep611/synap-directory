# Claude work log: audit fixes (2026-11-07)

Plain-language log of what changed. Each item: **Before → After → Why it's better.** Finding IDs (like `SEC-01`) point to `AUDIT.md`.

---

## ⚠️ Do these 3 steps before deploying

The code is done, but your database still has the old shape. Run these from the project folder:

1. `bun run db:prepare`: dry run. It lists duplicate links and other rows that would block the new rules.
2. `bun run db:prepare --apply`: removes them. For each duplicate URL it keeps the **oldest** copy, all in one transaction.
3. `bun run db:push`: adds the new tables, columns, indexes and unique rules.

Then run `bun run build` once to confirm. I couldn't run the full build here because it needs to reach your database.

---

## 1. Security

| What | Before | After | Why it's better |
|------|--------|-------|-----------------|
| Next.js (SEC-01) | 16.0.10, with 4 critical advisories (incl. remote code execution in image handling) | 16.4.5 | Closes the known critical/high holes |
| Better Auth / Drizzle / zod (SEC-02) | 1.4.18 / 0.45.1 / 4.3 with open advisories | 1.7.18 / 0.45.4 / 4.6.7. `undici` pinned to 7.30.2 | Audit went from **6 critical + 75 high** to **0 critical**. The highs left are only in dev tools (eslint etc.), not in the live site |
| Sign-up (SEC-03) | Anyone could create an account | Sign-up disabled. Only your seeded admin exists | Nobody else can get in or fill your user table |
| Admin pages (SEC-03) | Pages only checked "is someone logged in", and only in the browser | Server checks "is this the **admin**" before rendering | Real protection, not just a hidden page |
| Unprotected write (SEC-04) | `getResourceTypes` wrote to the DB with no login | Removed. Types are created on demand inside admin-only actions | No public endpoint can write anymore |
| Link scraper (SEC-05) | Accepted any URL (`javascript:`, internal IPs), followed any redirect, no timeout | http(s) only, blocks private/internal IPs on every redirect, 8 s timeout, 2 MB limit | Can't be tricked into reading internal addresses or hanging |
| Login rate limit (SEC-06) | In-memory, so on Vercel each server had its own counter | Stored in the DB: 5 sign-in attempts per minute per IP | Brute-force protection actually works on Vercel |
| Image upload (SEC-07) | Any file, any size | PNG/JPG/WEBP/GIF/AVIF only, max 5 MB | No junk or huge uploads |
| Error messages (SEC-08) | Raw DB errors shown in toasts | Clean messages. Details only in server logs | No internal info leaks |
| Security headers (SEC-09) | None | CSP, no framing, nosniff, HSTS, referrer policy | Blocks clickjacking and a class of injection attacks |
| Submit form safety | No checks at all | Strict length limits, URL check, hidden honeypot field, 5 submissions/hour per IP (IP stored only as a salted hash), queue cap, invisible-character stripping | Spam and garbage input are rejected before they reach you |

## 2. Speed / efficiency

| What | Before | After | Why it's better |
|------|--------|-------|-----------------|
| Home page queries (PERF-01) | 1 DB request **per category** (40 categories = 41 requests) | **1 query** for the whole feed (window function) | Home page DB work stays the same however many categories you add |
| Icon bundle (PERF-02) | Every lucide icon (~1,500) shipped on every page | Only the ~40 icons offered for categories | Much smaller JavaScript on every page |
| Waterfalls & duplicates (PERF-03) | Home and category pages ran queries one after another, and fetched categories twice | Independent queries run in parallel, shared data fetched once per request | Fewer round trips, faster pages |
| DB indexes (PERF-04) | None on any lookup column | Indexes on category, dates, recycle bin, tags, and all foreign keys | Queries stay fast as data grows |
| Stale pages (PERF-05) | New links didn't show on home, and sidebar counts went stale | Every change refreshes the whole site cache | Always up to date, still served from cache |
| Unbounded lists (PERF-06) | Prompts and the admin library loaded everything | Prompts 30 per page, library 50 per page, searches escaped | Pages stay light with lots of content |
| Admin dashboard (PERF-07) | 1,237-line browser-only page that reloaded everything (and ran 4 DB inserts) after each click | Server-rendered page with small interactive parts. Only the changed data refreshes | Faster first load, less work per action |
| Animations (PERF-08) | framer-motion on static pages, plus a third-party noise image | framer-motion removed entirely, external image gone | Less JavaScript, no third-party request |

## 3. Code structure & data integrity

| What | Before | After | Why it's better |
|------|--------|-------|-----------------|
| Deleting a category (DES-01) | Failed silently on the database rule but showed "Category deleted" | Dialog asks: **Move to Unsorted** or **Move to Recycle Bin**, then does it in one transaction. Toasts show the real result | Does what it says, and you choose what happens to the items |
| Polymorphic model (DES-02) | Rules existed only in code: tag links could duplicate, a bookmark could have 0 or 2 content rows, same URL could be saved twice | Enforced by the database: composite key on tag links, one content row per bookmark, **unique URL** | Bad data can't get in, even by accident |
| Duplicate detection (claude.md #2) | None | Exact-URL check when you click Analyze (warning shown), again on save, and on public submissions. Tells you if the copy is in the Recycle Bin | No more duplicate links |
| Multi-step saves (DES-03) | Bookmark, tags and details saved separately; a failure left half-saved "Untitled" items | One transaction per save (`db.batch`) | All or nothing |
| Public submissions (DES-04) | Form always failed ("Unauthorized"); "Apply Now" did nothing | Working submit page → review queue → Approve/Reject in a dashboard tab | The feature actually works, and you stay in control |
| Data layer (DES-05) | DB queries inside components; "get the title" logic copied 4 times; read functions were public endpoints | All reads in `src/server/queries/`, one shared SQL helper, actions folder holds only mutations | One place to change, nothing exposed by accident |
| Card type (DES-06) | Card picked by the category's name ("articles") | Picked by the item's real type. Articles get a badge on the same card | Correct display everywhere |
| Markdown posts | Mixed rules | Prompts live **only** on `/prompts` (as you asked) | Clear separation |
| Route clashes (DES-07) | A category named "Prompts" or "Admin" became unreachable | Reserved names are blocked with a clear message | No hidden categories |
| Dead code (DES-08) | Neural Graph, Benchmarks, unused headers/cards, 3 unused packages | Removed (~1,000 lines, `d3-force`, `react-force-graph-2d`, `framer-motion`) | Smaller, easier to understand |
| Soft delete | `deleted_at` column existed but nothing used it | Full **Recycle Bin**: trash, restore, delete forever, empty bin. Public pages hide trashed items | Mistakes are reversible |
| Unsorted items | Not a thing | Library filter "Unsorted" + per-row "move to category" | Easy to re-file items after deleting a category |
| Duplicated helpers (DES-09) | `slugify`, Cloudinary setup and types copied around | One copy each | Less drift |
| Giant component (DES-10) | One 1,237-line dashboard file | ~10 focused files (one per tab and piece) | Easier to change safely |
| Errors & loading (DES-11) | DB outage looked like "empty directory"; no loading or error pages | `error.tsx`, `not-found.tsx`, `loading.tsx` skeleton | You see what's actually happening |
| Types & env (DES-12) | `as string` casts, `any`, env vars unchecked | zod on every input, env validated at startup | Bad input or config fails early and clearly |
| Tests (DES-13) | None | `bun test` with 16 tests for URL safety, SSRF guard, slugs, submission rules and icons | Core safety rules are checked automatically |
| `.env.example` (DES-14) | Git-ignored and missing 3 vars | Committed and complete | A fresh setup knows what to fill in |
| Auth schema | Missing columns the admin plugin expects | Added `banned`, `ban_reason`, `ban_expires`, `rate_limit` table, and indexes on session/account | Matches what Better Auth needs |

## 4. UI / design

| What | Before | After | Why it's better |
|------|--------|-------|-----------------|
| Mobile (UI-01) | Fixed 256px sidebar left ~134px for content on phones | Top bar + slide-out drawer on mobile. Collapse setting remembered | Usable on phones |
| Two design styles (UI-02) | New zinc style vs old serif/yellow-glow style | Everything uses the newer style (black, zinc, one amber accent) | Feels like one product |
| Fonts (UI-03) | Headings in accidental Times New Roman; "mono" text wasn't mono | Inter + Geist Mono loaded properly; serif removed | Fonts render as intended |
| Page titles (UI-04) | 4 pages had no title; category pages never showed their name; prompt page titled "Neural Codex" | One `PageHeader` on every page; category name + section + count; prompt page shows the prompt's title and full text | Clear where you are |
| Cards & grids (UI-05) | 3 card heights in one grid; 4 different grid layouts | One card shell, one grid (1/2/3/4 columns) | Tidy, even rows |
| Colors (UI-06) | 9+ accent colors, 7 shades of black, 4 focus colors | Tokens in `globals.css`: one background scale, zinc grays, amber accent, red danger | Consistent and easy to tweak |
| Components (UI-07) | ≥9 button styles, ≥7 input styles, copy-pasted pill classes | `components/ui`: Button, Field/Input, Pill, Badge, EmptyState, PageHeader, Modal | Change once, applies everywhere |
| Accessibility (UI-08) | No labels on icon buttons, delete buttons only visible on hover, no focus ring, unlinked labels | Every icon button labelled, actions always visible, global focus ring, labels linked to inputs, accessible `<dialog>` modal, reduced-motion support | Works with keyboard and screen readers |
| Type/radius scale (UI-09) | 9 odd font sizes, 9 radius styles | 11/13/15/20/30px; xl/lg/full radius | Cleaner visual rhythm |
| Fake/stale content (UI-10) | "5 MIN" read time on every article, "Q1 2026" slots, blank dashboard while loading | Removed; loading skeleton added | Honest UI |

---

## Not done yet (next phase, from `claude.md`)

- **Ctrl+K fast search** with Postgres full-text search (#3)
- **Favorites / most-clicked** in the sidebar (#4)

The new structure is ready for both: queries live in `src/server/queries/`, and the shared SQL helpers and indexes are in place.

## Small trade-offs to know about

- Category pages still load **all** links of that category, so tag filtering stays instant. That's fine for hundreds of links per category; it would need pagination for many thousands.
- A link that goes to the Recycle Bin because its category was deleted comes back as **Unsorted** when restored, since the category no longer exists.
- Old categories with an icon name that isn't in the new 39-icon list show the default `#` icon. Pick a new one in the dashboard.
- `migrations/` is now historical only. The DB is managed with `drizzle-kit push`, as you already do.

---

## Follow-up fix: dev server errors (2026-11-07)

| What | Before | After | Why it's better |
|------|--------|-------|-----------------|
| Fonts | `next/font/google` downloaded Inter + Geist Mono from Google on every dev start/build, and failed with warnings when offline | Font files bundled in `src/app/fonts/` (OFL licenses included) and loaded with `next/font/local` | No network needed for fonts; dev and builds are faster and can't fail on Google Fonts |
| DB down = whole site crashes | Sidebar query in the root layout threw, so every page 500'd with a raw error | Sidebar falls back to the static nav; pages show the styled error page; new `global-error.tsx` as a last resort | A DB hiccup shows a friendly "try again" page instead of a stack trace |
| `ETIMEDOUT` to Neon | Network issue on the dev machine (not code) | See the notes in the chat for diagnosing WSL/Node networking | — |
