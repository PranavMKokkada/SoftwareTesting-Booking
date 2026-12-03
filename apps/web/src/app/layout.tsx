import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SessionProvider } from "@/providers/SessionProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "StayWise | A better way to book a stay",
  description: "Find a thoughtful stay, see the full price, and book with confidence."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <SessionProvider>
          <SiteHeader />
          <main id="main-content">{children}</main>
          <footer className="site-footer">
            <div className="footer-inner">
              <span className="footer-brand">staywise</span>
              <span>Fictional stays. Clear prices. A calmer way to book.</span>
              <span>Demo platform · No real payments</span>
            </div>
          </footer>
        </SessionProvider>
      </body>
    </html>
  );
}
