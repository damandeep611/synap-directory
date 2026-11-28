"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronLeft, Eye, EyeOff } from "lucide-react";
import { authClient } from "@/utils/auth-client";

type LoginFormProps = {
  nextPath: string;
};

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError(false);

    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
        rememberMe,
      });

      if (res.error) {
        setError(true);
        setLoading(false);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError(true);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-1)] flex flex-col px-6 py-5 pb-7">
      <Link
        href="/library"
        className="self-start flex items-center gap-2 h-8 pl-1.5 pr-2.5 rounded-[8px] text-[13px] text-[var(--text-2)] hover:text-[var(--text-1)] no-underline transition-colors"
      >
        <ChevronLeft size={14} strokeWidth={2} />
        Back to library
      </Link>

      <main className="flex-1 flex items-center justify-center py-10">
        <div className="w-[380px] max-w-full flex flex-col gap-7">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="w-11 h-11 rounded-[12px] bg-[var(--text-1)] flex items-center justify-center shadow-[0_10px_30px_-10px_rgba(242,242,243,0.25)]">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--bg-app)"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="6" cy="7" r="2.2" />
                <circle cx="18" cy="7" r="2.2" />
                <circle cx="12" cy="18" r="2.2" />
                <path d="M7.8 8.8l3 7M16.2 8.8l-3 7" />
              </svg>
            </div>
            <div className="flex flex-col gap-1.5">
              <h1 className="m-0 text-[24px] font-semibold tracking-[-0.022em]">
                Sign in to devbin
              </h1>
              <p className="m-0 text-[14px] leading-normal text-[var(--text-3)]">
                Manage the library and use AI search.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3.5 p-[22px] bg-[var(--bg-panel)] border border-white/[0.08] rounded-[16px] shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_30px_60px_-30px_rgba(0,0,0,0.7)]"
          >
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 px-3 py-2.5 rounded-[10px] bg-[rgba(241,154,154,0.08)] border border-[rgba(241,154,154,0.25)] text-[13px] leading-[1.45] text-[var(--danger-text)]"
              >
                <AlertCircle
                  size={15}
                  strokeWidth={2}
                  className="text-[var(--danger)] shrink-0 mt-0.5"
                />
                <span>
                  That email and password don&apos;t match. Check them and try
                  again.
                </span>
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-[var(--text-soft)]">
                Email
              </span>
              <span className="flex items-center h-10 px-3 bg-[var(--bg-app)] border border-white/10 rounded-[10px] transition-all focus-within:border-[rgba(139,140,248,0.6)] focus-within:shadow-[0_0_0_3px_rgba(139,140,248,0.14)]">
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 min-w-0 bg-transparent border-0 outline-none focus-visible:shadow-none text-[var(--text-1)] placeholder:text-[var(--text-4)] text-[14px]"
                />
              </span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-[var(--text-soft)]">
                Password
              </span>
              <span
                className={`flex items-center h-10 px-3 bg-[var(--bg-app)] border rounded-[10px] transition-all focus-within:border-[rgba(139,140,248,0.6)] focus-within:shadow-[0_0_0_3px_rgba(139,140,248,0.14)] ${
                  error ? "border-[rgba(241,154,154,0.5)]" : "border-white/10"
                }`}
              >
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="flex-1 min-w-0 bg-transparent border-0 outline-none focus-visible:shadow-none text-[var(--text-1)] placeholder:text-[var(--text-4)] text-[14px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="w-[30px] h-[30px] -mr-1.5 flex items-center justify-center rounded-[7px] text-[var(--text-3)] hover:text-[var(--text-1)] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff size={16} strokeWidth={1.8} />
                  ) : (
                    <Eye size={16} strokeWidth={1.8} />
                  )}
                </button>
              </span>
            </label>

            <label className="flex items-center gap-2 text-[13px] text-[var(--text-2)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 m-0 accent-[var(--text-1)] cursor-pointer"
              />
              Keep me signed in for 30 days
            </label>

            <button
              type="submit"
              disabled={loading}
              className="h-[42px] mt-1 flex items-center justify-center gap-2 rounded-[10px] bg-[var(--text-1)] text-[var(--bg-app)] text-[14px] font-medium hover:-translate-y-px disabled:opacity-70 disabled:translate-y-0 transition-all cursor-pointer"
            >
              {loading && (
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full border-2 border-[color-mix(in_srgb,var(--bg-app)_25%,transparent)] border-t-[var(--bg-app)] animate-spin"
                />
              )}
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="m-0 text-center text-[13px] leading-normal text-[var(--text-4)]">
            Accounts are invite-only for now. Pro sign-up is coming soon.
          </p>
        </div>
      </main>

      <div className="flex justify-center gap-1.5 text-[12px] text-[var(--text-4)]">
        <span>Protected by rate limiting</span>
        <span aria-hidden="true">·</span>
        <span>Sessions via better-auth</span>
      </div>
    </div>
  );
}
