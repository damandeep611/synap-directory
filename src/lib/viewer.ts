import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "@/utils/auth";

export type Role = "visitor" | "user" | "pro" | "admin";

export type Viewer = {
  userId: string | null;
  name: string | null;
  role: Role;
  canSeePro: boolean;
  isAdmin: boolean;
};

function mapRole(rawRole: string | null | undefined): Role {
  if (rawRole === "admin") return "admin";
  if (rawRole === "pro") return "pro";
  return "user";
}

export const getViewer = cache(async (): Promise<Viewer> => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return {
      userId: null,
      name: null,
      role: "visitor",
      canSeePro: false,
      isAdmin: false,
    };
  }

  const role = mapRole((session.user as { role?: string | null }).role);
  return {
    userId: session.user.id,
    name: session.user.name ?? session.user.email ?? "User",
    role,
    canSeePro: role === "pro" || role === "admin",
    isAdmin: role === "admin",
  };
});

export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) {
    throw new Error("Unauthorized");
  }
  return viewer;
}
