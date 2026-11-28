# devbin — working rules for the coding agent

This repo is being rebuilt from an old prototype ("SynapDirectory") into **devbin**. The full plan is in **`phases.md`**. Follow it.

## Always
1. Read `phases.md` → "How to work through this file" before doing anything.
2. Work on branch `rebuild`, **one phase at a time, in order**. Never start the next phase before the current one is committed.
3. Before coding a screen, open its mockup image in `public/mockups/` and read its source in `docs/mockup-source/` for exact sizes and colours. Use the design tokens from `phases.md`; never hard-code hex colours in components.
4. At the end of each phase run `bun run lint`, `bunx tsc --noEmit` and `bun run build`, fix every error, tick every "Done when" item, then commit with the message given in the phase.
5. Use `bun` / `bunx` only.

## Never
- Never write to the live database. Every write script must call `assertNotLiveDb()` (`scripts/lib/guard.ts`). Never remove or bypass it. If `DATABASE_URL` equals `LIVE_DATABASE_URL`, stop and tell the owner.
- Never commit `.env` or print secret values.
- Never skip the visibility rule: all bookmark reads go through `src/lib/queries/*`, which hide `pro` bookmarks unless the viewer is `pro` or `admin`.
- Never write a server action or API route that changes data without calling `requireAdmin()` first (the only public writes are click/copy counters and suggestions, which are rate-limited).
- Never branch on a kind's slug in code (`if (kind === "repo")`). Use `kinds.hasContent` and `kinds.urlPattern`.
- Never add features listed under "Not in scope" in `phases.md`, and never make product or design decisions on your own.

## When unsure
Stop and ask the owner with a short, specific question. Steps marked **🧑 OWNER STEP** in `phases.md` must be done by the owner: explain exactly what to do and wait.

## Key files
| Path | Purpose |
|---|---|
| `phases.md` | The plan. Source of truth for what to build. |
| `public/mockups/*.png` | Approved designs. |
| `docs/mockup-source/` | Mockup source with exact CSS values (reference only). |
| `migration/export.json` | Backup of the old data (read-only). |
| `migration/taxonomy.json` | Category tree, kinds, prompt groups (seed source). |
| `migration/bookmark-map.json` | Where each old bookmark goes (import source). |
| `brainstorming.md` | Background and decisions. |
| `auth.md` | better-auth rules and common errors (read before touching auth). |
| `CODEBASE.md` | The OLD prototype. Only for finding what to delete; don't copy its patterns. |

## Stack
Next.js 16 (App Router; `params` are Promises; middleware is `src/proxy.ts`), React 19, TypeScript, Tailwind CSS v4, shadcn/ui, cmdk, motion, Drizzle ORM + Neon Postgres + pgvector, better-auth (admin plugin), Cloudinary, Gemini API (embeddings + explanations).
