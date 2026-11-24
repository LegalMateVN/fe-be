import { LegalIndexView } from "@/components/legal/legal-index-view";
import { LAWYER_LEGAL_INDEX_HREF } from "@/lib/legal";

// Terms & policies in the lawyer portal's frame.
export default function LegalIndexPage() {
  return <LegalIndexView base={LAWYER_LEGAL_INDEX_HREF} />;
}
