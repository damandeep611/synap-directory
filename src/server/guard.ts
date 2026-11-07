import "server-only";
import { headers } from "next/headers";
import { auth } from "./auth";

/** Returns the session only when the caller is a logged-in admin. */
export async function getAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") return null;
  return session;
}

export const UNAUTHORIZED = { success: false as const, error: "Unauthorized" };
