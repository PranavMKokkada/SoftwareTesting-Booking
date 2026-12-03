"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section className="page-width error-page"><p className="eyebrow">A momentary pause</p><h1>We couldn’t finish loading this page.</h1><p>Try again. Your booking is not confirmed until the system says it is.</p><button className="button button-dark" onClick={reset} type="button">Try again</button></section>;
}
