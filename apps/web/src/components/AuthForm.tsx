"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiFetch, safeNextPath } from "@/lib/api";
import { useSession } from "@/providers/SessionProvider";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useSession();
  const nextPath = safeNextPath(params.get("returnTo"));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      await apiFetch(isRegister ? "/auth/register" : "/auth/login", {
        method: "POST",
        body: JSON.stringify(isRegister ? { name, email, password } : { email, password })
      });
      await refresh();
      router.replace(nextPath);
      router.refresh();
    } catch (reason) {
      const apiReason = reason as { message?: string; payload?: { error?: { fieldErrors?: Record<string, string[]> } } };
      setError(apiReason.message ?? "Your account request could not be completed.");
      setFieldErrors(apiReason.payload?.error?.fieldErrors ?? {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-layout page-width">
      <div className="auth-story"><p className="eyebrow eyebrow-light">Your next stay</p><h1>{isRegister ? "A softer start to your next trip." : "Good to have you back."}</h1><p>{isRegister ? "Make an account to keep your bookings close and your plans clear." : "Sign in to pick up where your plans left off."}</p><div className="auth-art" aria-hidden="true"><span className="auth-art-sun" /><span className="auth-art-building" /><span className="auth-art-hill" /></div></div>
      <div className="auth-card"><p className="eyebrow">{isRegister ? "Join StayWise" : "Welcome back"}</p><h2>{isRegister ? "Create your account" : "Sign in"}</h2><p className="auth-helper">{isRegister ? "Your details stay on this demo platform." : "Use the email and password for your account."}</p>
        <form className="stack-form" onSubmit={submit} noValidate>
          {isRegister && <div className="field"><label htmlFor="auth-name">Name</label><input id="auth-name" autoComplete="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? "name-error" : undefined} />{fieldErrors.name && <span className="field-error" id="name-error">{fieldErrors.name[0]}</span>}</div>}
          <div className="field"><label htmlFor="auth-email">Email</label><input id="auth-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "email-error" : undefined} />{fieldErrors.email && <span className="field-error" id="email-error">{fieldErrors.email[0]}</span>}</div>
          <div className="field"><label htmlFor="auth-password">Password</label><input id="auth-password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? 12 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? "password-error" : isRegister ? "password-help" : undefined} />{fieldErrors.password ? <span className="field-error" id="password-error">{fieldErrors.password[0]}</span> : isRegister ? <span className="field-help" id="password-help">Use at least 12 characters.</span> : null}</div>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <button className="button button-search button-full" type="submit" disabled={busy}>{busy ? "Working…" : isRegister ? "Create account" : "Sign in"}</button>
        </form>
        <p className="auth-switch">{isRegister ? "Already have an account?" : "New to StayWise?"} <Link href={`${isRegister ? "/login" : "/register"}${params.get("returnTo") ? `?returnTo=${encodeURIComponent(params.get("returnTo") ?? "")}` : ""}`}>{isRegister ? "Sign in" : "Create an account"}</Link></p>
        <p className="demo-note">Demo platform only. No real payment details are requested.</p>
      </div>
    </section>
  );
}
