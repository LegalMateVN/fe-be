import { LegalIndexView } from "@/components/legal/legal-index-view";
import { LEGAL_INDEX_HREF } from "@/lib/legal";

// Terms & policies in the site's frame.
export default function LegalIndexPage() {
  return <LegalIndexView base={LEGAL_INDEX_HREF} />;
}
