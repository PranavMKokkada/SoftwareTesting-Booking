import Link from "next/link";

export default function NotFound() {
  return <section className="page-width error-page"><p className="eyebrow">404 · Not found</p><h1>This page has checked out.</h1><p>The address may be incorrect, or this page may have moved.</p><Link className="button button-dark" href="/">Back to StayWise</Link></section>;
}
