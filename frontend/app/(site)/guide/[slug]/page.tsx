import { GuideTopicView } from "@/components/guide/guide-topic-view";
import { GUIDE_INDEX_HREF } from "@/lib/guide";

// One topic of the user guide in the site's frame.
export default function GuideTopicPage() {
  return <GuideTopicView base={GUIDE_INDEX_HREF} />;
}
