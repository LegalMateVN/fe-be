import { GuideHeader } from "@/components/guide/guide-header";

// The user guide: its own route group outside the client site's shell, like
// /legal, because the site sends a signed-in lawyer to their own area — and
// lawyers read the guide too, as does a guest before signing up.
export default function GuideLayout({ children }: LayoutProps<"/guide">) {
  return (
    <div className="min-h-dvh bg-muted/30">
      <GuideHeader />
      {children}
    </div>
  );
}
