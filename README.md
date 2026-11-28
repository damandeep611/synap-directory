# devbin

A curated personal library of developer tools, libraries, repos, models, articles, and prompts — with hybrid keyword + semantic AI search and streamed explanations.

## Stack

- **Framework:** Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS v4)
- **UI:** shadcn/ui (Radix / Base UI), `cmdk`, `motion`, `sonner`, `lucide-react`, `geist`
- **Database:** Neon Postgres + `pgvector` + Drizzle ORM (`drizzle-orm/neon-http`)
- **Auth:** `better-auth` (email + password, `admin` plugin with `user`, `pro`, `admin` roles)
- **Media & AI:** Cloudinary (thumbnail hosting), Gemini REST API (`gemini-embedding-2` 768-dim vectors, `gemini-3.5-flash-lite` streamed explanations)

## Setup

1. Install dependencies:
   ```bash
   bun install
   ```

2. Copy `example.env` to `.env` and fill in the environment variables (`DATABASE_URL`, `LIVE_DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `CLOUDINARY_*`, `GEMINI_*`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).

3. Run database migrations and seed taxonomy + admin user:
   ```bash
   bun run db:migrate
   bun run db:seed
   ```

4. Start the development server:
   ```bash
   bun run dev
   ```

## Scripts

| Script | Purpose |
|---|---|
| `bun run dev` | Start Next.js dev server |
| `bun run build` | Production build |
| `bun run start` | Start production server |
| `bun run lint` | Run ESLint |
| `bun run db:generate` | Generate Drizzle migrations |
| `bun run db:migrate` | Apply Drizzle migrations |
| `bun run db:reset` | Reset branch database (guarded by `assertNotLiveDb()`) |
| `bun run db:seed` | Seed taxonomy, kinds, and admin account |
| `bun run db:import` | Import bookmarks from `migration/` |
| `bun run db:embed` | Generate Gemini embeddings for bookmarks (`--all` to re-embed all) |
| `bun run db:thumbnails` | Backfill missing `og:image` thumbnails & migrate external images to Cloudinary |
| `bun run db:studio` | Open Drizzle Studio |

## Project docs

- [phase.md](phase.md) — Current task for the coding agent (theme, navigation speed, home search)
- [guide.md](guide.md) — Owner's guide to how the scripts and systems work
- [brainstorming.md](brainstorming.md) — Product background and design decisions
- [CODEBASE.md](CODEBASE.md) — Architecture, data model, and security rules
