# Brainstorming — SynapDirectory rebuild

Part 1 is my original thoughts. Part 2 is the plan that came out of reviewing them against the current codebase (see `CODEBASE.md`).

---

# Part 1 — My thoughts, core problems and other stuff

### About the purpose of this app
I built this web app to store the tools and libraries most devs use, some hidden gems from Hugging Face, and GitHub tools and open source projects. I categorize them so they're easy to find again. There is also a prompts page that stores prompts I made or picked from other prompt libraries, so I keep the useful ones and don't have to browse other prompt libraries again or bookmark those 10–12 prompts. The admin page exists so I can easily add bookmarks, tag them and put them in categories, so things can be found easily.

### Core problems
1. The main problem right now is the category names, and there is no solid subcategory system. Most devs wouldn't find the category names intuitive for the tools inside them, so they have to browse around to get a sense of what each category contains. Current category items include:
   - *(TODO: list current categories)*
2. Categories are flexible because they can be created from the admin panel, and that flexibility to create sidebar sections and categories is good. But the flow for doing it isn't efficient and can be improved.
3. No subcategories. Tags are used to sub-filter categories, but as many more bookmarks get added, a few categories may need 2–3 subcategories.
4. The tag system in the admin panel. Picking tags for a new post is laggy and inefficient. Adding a post should become a fast flow after using it 10–12 times, instead of feeling like a new interface every time (at least that's how it feels now, because the design and interface are very tacky).

### Design problems and quality
1. The whole web app feels like searching through a 2006 forum website, and the dark theme colors make it feel more anxious. The interface should feel modern and easy to use, with some micro-interactions and animations when navigating the library.
2. I added some images I think are good-quality design, including a few dashboards: `public/design/dashboard-one.png`, `dashboard-two.png`, `sidebar-design.png`, `subcategory-show.png`, `panel-design.png`.

### AI integration and auth
1. I want to build a home page with a dashboard design that conveys quality, because I'm also thinking of using AI with this library. AI will be limited to the admin (me) and paid users, not everyone, because at the start I'll be using a free API key from Gemini or another low-cost API platform.
2. Designs I have in mind: `public/design/homespacewithai.png` and `public/design/homepage-ai.png`. The user types something like "find me some design libraries so I can look for inspiration for my X web app that I'm about to build". It then shows related bookmarks using tags and some optional info I add with the bookmark (for when it isn't obvious from the bookmark itself), and the user sees the results.
3. Should we use an embeddings API instead of a costly API, or run a small open-source embedding model directly on the backend?
4. Only call an AI API when we want an AI-written explanation alongside the results (e.g. "Use Mobbin for flow inspiration and Dribbble for visual style...").

---

# Part 2 — Plan / response

**Recommendation: rebuild, keeping the boilerplate.** The new taxonomy (subcategories, intuitive names, a faster add flow, AI search) doesn't fit the current schema, so patching it would cost more than starting fresh.

## Rebuild or refactor
- **Keep:** the Next.js, Tailwind, Drizzle and Neon setup, the better-auth wiring, the Cloudinary config, and the metadata scraper in `fetchUrlMetadata`.
- **Throw away:** the schema, the 1,240-line dashboard page, `SidebarSectionPage`, `NeuralGraph`, the static benchmarks page and all the card components.
- **Before anything else:** export the ~150 bookmarks to JSON, then import them into the new schema with a script.

## Problems 1–3: names, the add flow, subcategories
The schema change that solves all three:

- **Categories become a tree.** Add a `parent_id` column with a maximum depth of 2–3, e.g. *Design → Inspiration → Landing pages*. This gives subcategories and the nested sidebar from `subcategory-show.png`. Sidebar "sections" just become top-level categories, so that table goes away.
- **One `bookmarks` table** with a `kind_id` pointing to a **`kinds` table** (`id, name, slug, icon, sort_order, has_content, url_pattern?`). Kinds are managed from the admin like categories (Tool, Library, Repo, Model, Space, Article, Prompt, … add more any time). This replaces the three extension tables and the `COALESCE` queries over them.
  - Rule: **code never branches on a kind's slug.** Behaviour comes from data. Metadata enrichment is chosen by URL domain (github.com, huggingface.co), a body editor is shown when `has_content` is true (prompts), and the optional `url_pattern` auto-selects a kind when a URL is pasted.
- **Each bookmark gets a `visibility` column**: `public | pro`. `public` is visible to everyone; `pro` is visible only to the admin and paid users. It is enforced in the server queries (never only hidden in the UI), and it also applies to search and AI results. Visitors don't see `pro` bookmarks at all, not even as locked teasers.
- **Each bookmark gets a `notes` field.** It's the optional "when or why to use this" text, and it matters a lot for AI search later.
- **Tags become global** instead of belonging to one category. A tag like `react` or `open-source` should work everywhere. Tags are for features across categories; subcategories are for browsing.
- **Rename categories by what a developer is trying to do**, not by what the thing is. For example: *UI Components, Design Inspiration, Animation, Auth, Databases & ORMs, AI / LLM Tools, Models & Datasets, Dev Productivity*.
  - TODO: list the current categories (or read them from the database) and map old → new.

## Problem 4: the tag picker and adding bookmarks
Make adding a bookmark a **quick-add panel opened with a keyboard shortcut**, not a dashboard page:

1. Paste a URL and it fetches the metadata automatically. GitHub and Hugging Face links get extra data from their APIs, such as topics and the model type (no star counts).
2. It **suggests a category and tags** based on similar bookmarks already saved. This uses the embeddings described below.
3. A tag picker you can drive from the keyboard: recent and most-used tags first, typing filters the list, and Enter creates a new tag on the spot.
4. A `⌘↵` shortcut saves. After 10 uses this becomes muscle memory, which is the "fast flow" from problem 4.

Add a table view with bulk editing for fixing categories and tags afterwards.

## Design
**The theme is dark by default.** The images in `public/design/` are references for **layout, structure and components only**, not for the color theme. A light mode can be added later as an option (dark/light/system switch like the one in `panel-design.png`).

Fixing the "anxious" feel of the current dark theme:
- **Background:** use a soft dark like `#0f0f11` or `#111113` instead of pure `#000` black.
- **Cards:** make them slightly lighter than the background (`#17171a`–`#1c1c1f`) with very subtle borders (`white/6–8%`).
- **Text:** off-white text with a secondary gray; avoid harsh white on black.
- **Accent:** one restrained accent color instead of many glowing gradients.
- **Spacing:** generous spacing, rounded cards (12–16px radius) and calm hierarchy, borrowed from the references.

Layout:
- **Library page:** take it from `sidebar-design.png`, which is already a good dark example. It has a search bar opened with ⌘K, a grid/list toggle, sorting, filters, and cards showing an image, title and domain.
- **Sidebar:** a nested collapsible tree, like `subcategory-show.png`.
- **Home:** an AI search hero in the style of `homepage-ai.png`/`homespacewithai.png`: a big search box, clickable example queries, then recently added bookmarks and a category grid.
- **Building blocks:** shadcn/ui (Radix) plus `cmdk` for the ⌘K menu and the tag picker, and `motion` for small animations such as layout transitions and hover states.

## AI (questions 3 and 4)
Use **embeddings for search** and call an **LLM only for the optional explanation**.

- **Storage:** keep the embeddings in **pgvector on Neon**, which supports it natively, so no separate vector database is needed.
- **What gets embedded:** for each bookmark, its title, description, notes, tags and category path, embedded once when it's saved. Embedding all ~150 bookmarks costs essentially nothing.
- **Which embedding model:** a hosted embeddings API, such as Gemini's embedding model on its free tier. Don't run a local model on a serverless host like Vercel, because the model files make cold starts slow. A local model only makes sense on a VPS.
- **Search:** combine Postgres full-text search with vector search. Full-text catches exact names like "shadcn"; vectors catch intent like "design inspiration for my SaaS".
- **The written explanation** ("Use Mobbin for flows, Dribbble for visuals…"): send the top 8–10 results to a small, cheap LLM and stream its answer. Only signed-in admin or paid users get it, with a rate limit. Everyone else still gets the free embedding search.

## Phases
0. Export all bookmarks to JSON as a backup.
1. Build the new schema and an import script, and map the old categories to the new taxonomy.
2. Build the new UI shell (dark): sidebar tree, library grid/list, ⌘K search, prompts page.
3. Build the quick-add flow for the admin.
4. Add embeddings and semantic search on the home page.
5. Add the LLM explanation, public sign-up with a paid role, and payments, in that order and only once the rest feels good.

## Misc
- `README.md` is still the default create-next-app text. Replace it with a short project overview that links to `CODEBASE.md` once the plan is settled.

## Decisions (2026-11-28)
- **Mockups:** approved. They live in the "SynapDirectory Mockups" design canvas (claude.ai artifact): home, library (visitor and admin views), quick-add, prompts, sidebar, manage bookmarks, taxonomy, ⌘K palette, bookmark detail and sign-in.
- **Visual system:** dark by default. Sidebar `#141416`, content panel `#1a1a1d`, cards `#202023`/`#222225`, text `#f2f2f3`/`#b0b0b8`/`#9a9aa3`, one indigo accent `#8b8cf8` used only for AI and focus. Top-level categories get a lucide icon plus one muted colour from a fixed set of 8; subcategories inherit them. Font: Geist / Geist Mono. Colours are defined as variables so light mode can be added later.
- **Who sees what:** the library and prompts are public, except `pro` bookmarks. Keyword and semantic search is free for everyone; the AI-written explanation needs a signed-in admin or paid user. Pinned bookmarks are curated by the admin and visible to everyone.
- **Card click:** clicking a card opens the website directly. A details icon appears on hover and opens a detail modal (notes, tags, category, related bookmarks, "Open site").
- **Sign-in:** one `/login` page (email and password via better-auth). For now only the seeded admin can sign in; there is no public sign-up link until phase 5. Admin controls appear inline on normal pages, plus `/manage` and `/taxonomy`.
- **Deploy target:** Vercel.
- **Embeddings:** `gemini-embedding-2` with 768 dimensions (key in `GEMINI_API_KEY`, see `example.env`), stored in pgvector on Neon.
- **AI explanation:** `gemini-3.5-flash-lite`, rate-limited and streamed. Both models were tested with the project's key on 2026-11-28.
- **Thumbnails:** save the page's `og:image` to Cloudinary when a bookmark is saved, with a sketch placeholder as fallback.
- **Rebuild workflow:** same repo on a new branch, with the new schema on a Neon database branch, so the live site keeps working until the switch-over.
- **UI kit:** shadcn/ui, `cmdk` and `motion`.
- **Tag rules:** lowercase, singular, hyphenated (`open-source`).
- **Later (phase 5):** public sign-up, the Pro price and the payment provider.

- **Name:** the rebuilt app is called **devbin**. Use it in the sidebar, page titles and the sign-in page.
- **Taxonomy:** final. The tree is Design / Development / AI / Learn, with prompt groups in a separate `prompts` scope. It's defined in `migration/taxonomy.json`; where each old bookmark goes is in `migration/bookmark-map.json`, and entries with `skip: true` are not imported. Portfolios go under Design › Inspiration, blogs under Learn, and the old Templates SaaS sites count as design inspiration.
- **Suggest a link:** keep the public submission feature. Visitors submit a URL plus an optional note, and it lands in a Suggestions tab on the Manage screen to approve (pre-filled into quick-add) or reject.
- **Old URLs:** no redirects, because the old app was a prototype with no users. Old routes are deleted.
- **Implementing agent:** Gemini CLI. `GEMINI.md` gets rewritten as working rules that point to the plan.

## Open TODOs
- The rebuild (phases 0–13) is done. The current task is in `phase.md`: obsidian theme, instant home navigation and the animated home search. The owner runs every database command.
