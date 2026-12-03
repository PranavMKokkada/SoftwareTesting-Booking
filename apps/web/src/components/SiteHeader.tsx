"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/providers/SessionProvider";

export function SiteHeader() {
  const { user, state, clear } = useSession();
  const [error, setError] = useState("");
  const router = useRouter();

  async function logout() {
    setError("");
    try {
      await apiFetch("/auth/logout", { method: "POST" });
      clear();
      router.push("/");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign out failed. Try again.");
    }
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="StayWise home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>staywise</span>
        </Link>
        <details className="mobile-menu">
          <summary aria-label="Open navigation menu">Menu</summary>
          <nav aria-label="Main navigation">
            <Link href="/search">Find a stay</Link>
            {user && <Link href="/my-bookings">My bookings</Link>}
            {user?.role === "ADMIN" && <Link href="/admin">Admin</Link>}
            {!user && state !== "loading" && <Link href="/login">Sign in</Link>}
          </nav>
        </details>
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link href="/search">Find a stay</Link>
          {user && <Link href="/my-bookings">My bookings</Link>}
          {user?.role === "ADMIN" && <Link href="/admin">Admin</Link>}
        </nav>
        <div className="header-account">
          {state === "loading" ? <span className="session-label">Checking session…</span> : null}
          {state === "error" ? <span className="session-label" role="status">Account service unavailable</span> : null}
          {user ? (
            <>
              <span className="account-name">Hi, {user.name.split(" ")[0]}</span>
              <button className="button button-small button-outline" onClick={logout} type="button">Sign out</button>
            </>
          ) : state === "ready" ? <Link className="button button-small button-dark" href="/login">Sign in</Link> : null}
        </div>
      </div>
      {error && <p className="header-error" role="alert">{error}</p>}
    </header>
  );
}
