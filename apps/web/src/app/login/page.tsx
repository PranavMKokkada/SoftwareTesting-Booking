import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export default function LoginPage() {
  return <Suspense fallback={<div className="page-width loading-panel" role="status">Loading sign in…</div>}><AuthForm mode="login" /></Suspense>;
}
