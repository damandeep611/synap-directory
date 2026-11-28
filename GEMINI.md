# devbin — instructions for the coding agent

The current task is in **`phase.md`**. Read all of it before writing code, then do it in one session, in order, and commit once at the end.

- Follow the rules in `phase.md` section 0. In short: use `bun` only. Never run database commands or SQL that writes; print 🧑 OWNER STEPs for the owner instead. Don't change the schema, auth or the visibility rule. Don't use hex colours in components.
- The designs are in `public/mockups/` (`home-idle.png`, `home-searching.png`, `home-results.png`); exact values are in `docs/mockup-source/`.
- `CODEBASE.md` describes the current architecture. `guide.md` is the owner's notes; don't edit it.
- If something is unclear, stop and ask the owner one short question.
