# devbin — working rules for the coding agent

This repo is being rebuilt from an old prototype ("SynapDirectory") into **devbin**. The plan is in the **`phases/`** folder, and the current status is in **`PROGRESS.md`**.

## Start of every session
1. Read `phases/00-rules.md`, which holds the rules, design tokens and folder structure.
2. Read `PROGRESS.md` to find the next phase and what the last session left behind.
3. Read **only that phase** in its part file (`phases/part-a.md`, `part-b.md` or `part-c.md`), plus any appendix section it mentions (`phases/appendix.md`).
4. Do **one phase per session.** When it's done, stop.

## Always
- Work on branch `rebuild`, in order. Never start the next phase before the current one is committed.
- Before coding a screen, open its mockup in `public/mockups/` and read its source in `docs/mockup-source/` for exact sizes and colours. Use the design tokens; never hard-code hex colours in components.
- At the end of each phase:
  - run `bun run lint`, `bunx tsc --noEmit` and `bun run build`, and fix every error
  - tick every "Done when" item
  - update `PROGRESS.md`
  - commit with the message given in the phase
- Use `bun` / `bunx` only.

## Never
- **Never run database commands** (`db:generate`, `db:migrate`, `db:reset`, `db:seed`, `db:import`, `db:embed`, `db:thumbnails`, or any SQL that writes). The owner runs them. Stop with a 🧑 OWNER STEP listing the exact commands and wait for the pasted output. Read-only checks are allowed.
- Never change `src/db/schema/` or create migrations. The schema is final; if you think it needs a change, ask the owner.
- Never remove or bypass `assertNotLiveDb()` (`scripts/lib/guard.ts`).
- Never commit `.env` or print secret values.
- Never skip the visibility rule. All bookmark reads go through `src/lib/queries/*`, which hide `pro` bookmarks unless the viewer is `pro` or `admin`.
- Never write a server action or API route that changes data without calling `requireAdmin()` first. The only public writes are the click/copy counters and suggestions, and they are rate-limited.
- Never branch on a kind's slug in code (`if (kind === "repo")`). Use `kinds.hasContent` and `kinds.urlPattern`.
- Never add features from "Not in scope" in `phases/00-rules.md`, and never make product or design decisions on your own.

## When unsure
Stop and ask the owner one short, specific question.

## Key files
| Path | Purpose |
|---|---|
| `phases/00-rules.md` | Rules, design tokens, glossary, folder structure, out-of-scope list. |
| `phases/part-a.md` / `part-b.md` / `part-c.md` | The phases (A: 0–3, B: 4–8, C: 9–13). |
| `phases/appendix.md` | Schema code, import rules, rate limiting, AI prompt. |
| `PROGRESS.md` | Status, session notes, known issues, owner-run DB commands. |
| `public/mockups/*.png` | Approved designs. |
| `docs/mockup-source/` | Mockup source with exact CSS values (reference only). |
| `migration/*.json` | Old-data export, taxonomy, bookmark mapping (already imported). |
| `auth.md` | better-auth rules and common errors. |
| `brainstorming.md` | Background and decisions. |
| `CODEBASE.md` | The OLD prototype. Only for finding what to delete; don't copy its patterns. |

## Stack
- Next.js 16 (App Router; `params` are Promises; middleware is `src/proxy.ts`), React 19, TypeScript, Tailwind CSS v4
- UI: shadcn/ui, cmdk, motion
- Data: Drizzle ORM, Neon Postgres, pgvector
- Services: better-auth (admin plugin), Cloudinary, Gemini API (embeddings and explanations)
