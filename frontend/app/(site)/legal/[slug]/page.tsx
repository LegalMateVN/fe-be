import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { LEGAL_INDEX_HREF } from "@/lib/legal";

// One legal document in the site's frame.
export default function LegalDocumentPage() {
  return <LegalDocumentView base={LEGAL_INDEX_HREF} />;
}
