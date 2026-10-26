"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { HeroSection } from "@/components/home/hero-section";
import {
  AssistantSection,
  FaqSection,
  StepsSection,
  WhySection,
} from "@/components/home/info-sections";
import { LawyersSection } from "@/components/home/lawyers-section";
import { lawyersHref } from "@/components/site/site-header";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { getLawyerDirectory } from "@/services/lawyer-directory.service";
import { useAuthStore } from "@/store/auth-store";
import { useChatWidgetStore } from "@/store/chat-widget-store";
import { useComingSoonStore } from "@/store/coming-soon-store";
import { usePracticeAreaStore } from "@/store/practice-area-store";

export default function HomePage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense fallback={null}>
      <Home />
    </Suspense>
  );
}

function Home() {
  const user = useAuthStore((state) => state.user);
  const askInWidget = useChatWidgetStore((state) => state.ask);
  const showComingSoon = useComingSoonStore((state) => state.show);
  const areas = usePracticeAreaStore((state) => state.areas);
  const fetchAreas = usePracticeAreaStore((state) => state.fetchAreas);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [verifiedLawyerCount, setVerifiedLawyerCount] = useState<
    number | null
  >(null);

  // Every "AI assistant" button opens the full page; only the suggested
  // questions run in the widget, right on this page.
  const openAssistantPage = () => router.push("/assistant");

  useDocumentTitle("LegalMateVN");

  useEffect(() => {
    fetchAreas();
  }, [fetchAreas]);

  // Only the total is needed, whatever the lawyer list below is filtered by.
  useEffect(() => {
    getLawyerDirectory({ page: 1, limit: 1 })
      .then(({ meta }) => setVerifiedLawyerCount(meta.total))
      .catch(() => {});
  }, []);

  // The lawyer filter lives in the URL (?area=<slug>) so the header's
  // "Lĩnh vực" menu can link straight to it.
  const selectedArea = searchParams.get("area");

  const handleSelectArea = (slug: string | null) => {
    router.replace(slug ? `${pathname}?area=${slug}` : pathname, {
      scroll: false,
    });
  };

  // Lawyers and admins don't use the AI chat (see ChatWidget).
  const canUseAssistant = !user || user.role === "user";

  return (
    <>
      <HeroSection
        verifiedLawyerCount={verifiedLawyerCount}
        practiceAreaCount={areas?.length ?? null}
        canUseAssistant={canUseAssistant}
        onInstantConsult={() => showComingSoon("instant")}
        // Booking starts from a lawyer's page, so it opens the search.
        onBook={() => router.push(lawyersHref())}
        onAskAssistant={openAssistantPage}
      />
      <WhySection verifiedLawyerCount={verifiedLawyerCount} />
      <LawyersSection
        areas={areas}
        selectedArea={selectedArea}
        onSelectArea={handleSelectArea}
      />
      {canUseAssistant && (
        <AssistantSection
          onAskSample={askInWidget}
          onOpenAssistant={openAssistantPage}
        />
      )}
      <StepsSection />
      <FaqSection
        canUseAssistant={canUseAssistant}
        onOpenAssistant={openAssistantPage}
      />
    </>
  );
}
