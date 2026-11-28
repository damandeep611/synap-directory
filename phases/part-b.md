# Part B — The product (Phases 4–8)

> Before starting a phase: read `phases/00-rules.md` and `PROGRESS.md`, then **only your phase** below. "Appendix X" means the section in `phases/appendix.md`. Design tokens and the folder structure are in `phases/00-rules.md`.

When all five phases are done, the owner reviews Part B before Part C starts.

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
- [ ] Visitors never see `pro` bookmarks (🧑 ask the owner to set one bookmark to `pro` in Drizzle Studio, then view the page signed out); admins see them with the Pro chip.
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
