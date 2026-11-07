"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await signIn.email({ email, password });
      if (result.error) {
        setError(result.error.status === 429 ? "Too many attempts. Wait a minute and try again." : "Invalid email or password");
        return;
      }
      // The server page re-checks the admin role before showing the dashboard.
      router.replace("/admin/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-xl border border-white/10 bg-surface p-6">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg border border-white/10 bg-white/5">
          <ShieldCheck className="size-4 text-zinc-300" aria-hidden />
        </span>
        <div>
          <h1 className="text-[15px] font-semibold">Admin sign in</h1>
          <p className="text-[13px] text-zinc-500">Restricted area</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Email">
          {(id) => (
            <Input id={id} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        <Field label="Password">
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>

        {error && (
          <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-[13px] text-red-400">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" loading={loading} className="w-full">
          Sign in
        </Button>
      </form>
    </div>
  );
}
