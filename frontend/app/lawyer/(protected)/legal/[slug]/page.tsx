import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { LAWYER_LEGAL_INDEX_HREF } from "@/lib/legal";

// One legal document in the lawyer portal's frame.
export default function LegalDocumentPage() {
  return <LegalDocumentView base={LAWYER_LEGAL_INDEX_HREF} />;
}
