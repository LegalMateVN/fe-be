// The legal documents (terms of use, privacy policy, rules for lawyers):
// their own route group, outside the client site's shell, because the site
// sends a signed-in lawyer or admin to their own area — and they have to
// be able to read these too, as must a guest about to sign up.
export default function LegalLayout({ children }: LayoutProps<"/legal">) {
  return <div className="min-h-dvh bg-muted/30">{children}</div>;
}
