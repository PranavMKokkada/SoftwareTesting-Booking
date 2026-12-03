import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export default function RegisterPage() {
  return <Suspense fallback={<div className="page-width loading-panel" role="status">Loading registration…</div>}><AuthForm mode="register" /></Suspense>;
}
