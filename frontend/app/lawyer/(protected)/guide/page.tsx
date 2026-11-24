import { GuideIndexView } from "@/components/guide/guide-index-view";
import { LAWYER_GUIDE_INDEX_HREF } from "@/lib/guide";

// The user guide in the lawyer portal's frame.
export default function GuideIndexPage() {
  return <GuideIndexView base={LAWYER_GUIDE_INDEX_HREF} />;
}
