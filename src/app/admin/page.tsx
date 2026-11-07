import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/server/guard";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLoginPage() {
  if (await getAdminSession()) redirect("/admin/dashboard");

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-16">
      <LoginForm />
    </div>
  );
}
