import { GuideIndexView } from "@/components/guide/guide-index-view";
import { GUIDE_INDEX_HREF } from "@/lib/guide";

// The user guide in the site's frame.
export default function GuideIndexPage() {
  return <GuideIndexView base={GUIDE_INDEX_HREF} />;
}
