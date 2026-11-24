import { GuideTopicView } from "@/components/guide/guide-topic-view";
import { LAWYER_GUIDE_INDEX_HREF } from "@/lib/guide";

// One topic of the user guide in the lawyer portal's frame.
export default function GuideTopicPage() {
  return <GuideTopicView base={LAWYER_GUIDE_INDEX_HREF} />;
}
