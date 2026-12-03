import { Suspense } from "react";
import { SearchExplorer } from "@/components/SearchExplorer";

export default function SearchPage() {
  return <Suspense fallback={<div className="page-width loading-panel" role="status">Preparing your search…</div>}><SearchExplorer /></Suspense>;
}
