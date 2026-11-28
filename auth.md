# better-auth notes for devbin

Auth is already wired up in this repo. **Keep these files as they are:** `src/utils/auth.ts`, `src/utils/auth-client.ts`, `src/app/api/auth/[...all]/route.ts`, `src/db/schema/auth.ts`, `scripts/seed-admin.ts`. Phase 3 (`phases/part-a.md`) only adds `/login`, `src/proxy.ts`, `disableSignUp` and rate limiting.

## Rules
1. **Always pass the schema to the Drizzle adapter:** `drizzleAdapter(db, { provider: "pg", schema })`. Without it you get "The model 'user' was not found in the schema object".
2. **Only hash passwords with `hashPassword` from `better-auth/crypto`.** Any other hashing makes login fail with "Invalid password". The password lives in the `account` table (`providerId: "credential"`), not in `user`.
3. **The admin is created by the seed script**, never through the sign-up API: `bun run db:seed` reads `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Public sign-up is disabled (`emailAndPassword.disableSignUp: true`).
4. **Roles live in `user.role`:** `"admin"`, `"pro"` or `"user"` (the admin plugin uses `adminRoles: ["admin"]`). Read the role only through `getViewer()` in `src/lib/viewer.ts`.
5. **Protection is server-side.** `src/proxy.ts` redirects signed-out visitors away from `/manage` and `/taxonomy` (cookie check only), and every admin page and every mutating server action or API route calls `requireAdmin()`. Never rely on client-side `useSession()` + `useEffect` redirects for protection; they are for UI only.
6. **Keep `session.cookieCache` (5 minutes).** It stops sessions dropping during navigation. Side effect: a role change can take up to 5 minutes to apply until the user signs in again.
7. **The login page is `/login`** (not `/admin`). If already signed in, redirect to `/`.
8. **Get the session on the server with** `auth.api.getSession({ headers: await headers() })`. On the client use `authClient` from `src/utils/auth-client.ts` (`signIn.email`, `signOut`, `useSession`).

## Common errors
| Error | Fix |
|---|---|
| `The model 'user' was not found in the schema object` | Pass `schema` to `drizzleAdapter` (rule 1). |
| `Invalid password` with the right password | The hash wasn't made with `better-auth/crypto` (rule 2). Re-run `bun run db:seed` after deleting the user with `bun scripts/delete-admin.ts`. |
| `FAILED_TO_CREATE_USER` | Don't create users through the API; use the seed script (rule 3). |
| Signed out after navigating | `cookieCache` was removed (rule 6). |
