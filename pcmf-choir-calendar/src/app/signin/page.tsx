"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useApp } from "@/components/providers/app-provider";
import { Field, TextInput } from "@/components/ui/field";

interface SignInErrorState {
  message: string;
  code: string;
}

export default function SignInPage() {
  const router = useRouter();
  const { supabaseConfigured, authLoading, signIn, toast } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<SignInErrorState | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email || !password) {
      setError({ message: "Enter your email and password", code: "missing_fields" });
      return;
    }
    if (!supabaseConfigured) {
      setError({
        message: "Shared sign-in is not configured for this installation.",
        code: "not_configured",
      });
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password);
      toast("Signed in to the shared calendar", "success");
      router.push("/calendar");
    } catch (caught) {
      const failure = caught as { message?: string; code?: string };
      setError({
        message: failure.message || "Sign-in failed. Check your details and try again.",
        code: failure.code || "sign_in_failed",
      });
    } finally {
      setBusy(false);
    }
  };

  const emailHint = error?.code === "email_not_confirmed"
    ? "Confirm your email address before signing in."
    : error?.code === "not_configured"
      ? "Set the Supabase values in .env.example and apply supabase/schema.sql."
      : error?.code === "missing_fields" && !email
        ? "Enter the email invited by your administrator."
        : undefined;
  const passwordHint = error?.code === "invalid_credentials" || error?.code === "sign_in_failed"
    ? "Check the password, then try again."
    : error?.code === "too_many_requests"
      ? "Wait a moment before trying again."
      : error?.code === "weak_password"
        ? "This account needs a stronger password."
        : error?.code === "missing_fields" && !password
          ? "Enter your account password."
          : undefined;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-5 py-12">
      <div className="w-full max-w-md">
        <Link href="/welcome" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"><ArrowLeft size={16} aria-hidden="true" /> Back</Link>
        <div className="panel mt-6 p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-bg p-1.5 shadow-panel">
            <BrandLogo size={44} className="h-full w-full" priority />
          </span>
          <p className="eyebrow mt-6">Shared calendar</p>
          <h1 className="editorial-title mt-2 text-3xl text-ink">Sign in</h1>
          <p className="mt-2 text-sm text-muted">Use the account invited by your choir administrator.</p>
          {error ? (
            <div className="mt-6 rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger" role="alert">
              {error.message}
            </div>
          ) : null}
          {!supabaseConfigured ? (
            <p className="mt-6 rounded-lg bg-gold-soft p-4 text-sm text-gold-text">
              Supabase is not configured in this build. Use a device-local session from the welcome page, or copy .env.example to your environment and apply supabase/schema.sql.
            </p>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)} noValidate>
              <Field label="Email address" htmlFor="signin-email" hint={emailHint} required>
                <TextInput id="signin-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
              </Field>
              <Field label="Password" htmlFor="signin-password" hint={passwordHint} required>
                <TextInput id="signin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" />
              </Field>
              <button type="submit" className="btn btn-primary w-full" disabled={busy || authLoading}>{busy || authLoading ? "Signing in…" : "Sign in"}</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
