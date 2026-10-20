import { SiteShell } from "@/components/site/site-shell";

// Public pages (home now; the lawyer search later) and the full-page AI
// assistant share one header — see SiteShell. No auth guard here: guests
// can browse, and each action asks for a login when it needs one
// (/assistant has its own guard).
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteShell>{children}</SiteShell>;
}
