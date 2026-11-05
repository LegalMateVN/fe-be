"use client";

import { useEffect, useState } from "react";

import {
  LawyerBookingPanel,
  servicesForMode,
  type BookingMode,
} from "@/components/lawyer-page/lawyer-booking-panel";
import { LawyerPageDetails } from "@/components/lawyer-page/lawyer-page-details";
import { LawyerPageHero, scrollToSection } from "@/components/lawyer-page/lawyer-page-hero";
import { LawyerReviewsSection } from "@/components/lawyer-page/lawyer-reviews-section";
import { RelatedLawyersSection } from "@/components/lawyer-page/related-lawyers-section";
import type { BookingPrefill } from "@/lib/booking-prefill";
import type {
  LawyerAvailability,
  LawyerPublicProfile,
  LawyerPublicService,
} from "@/types/lawyer";

// A lawyer's public page, laid out like a hospital's doctor page: profile
// on the left, a sticky booking panel on the right that scrolls on its
// own when taller than the screen, reviews and similar lawyers below.
// Shared by /lawyers/[slug] and the lawyer's own "view as a client"
// (/lawyer/preview), which passes `preview` and its own availability.
// `prefill` is a booking the AI assistant filled in (step 9c): it starts the
// panel on that mode, service, time and problem; the user books it.
export function LawyerPageBody({
  lawyer,
  preview = false,
  loadAvailability,
  prefill = null,
}: {
  lawyer: LawyerPublicProfile;
  preview?: boolean;
  loadAvailability?: (slug: string) => Promise<LawyerAvailability>;
  prefill?: BookingPrefill | null;
}) {
  const [mode, setMode] = useState<BookingMode>(prefill?.mode ?? "scheduled");
  const [serviceId, setServiceId] = useState<number | null>(prefill?.serviceId ?? null);

  // The cards' "Đặt lịch tư vấn" link to #booking, which only exists once
  // the profile has loaded, so the browser's own jump can't find it.
  useEffect(() => {
    if (window.location.hash === "#booking") scrollToSection("booking");
  }, []);

  const chooseService = (service: LawyerPublicService) => {
    setMode(service.allowScheduled ? "scheduled" : "instant");
    setServiceId(service.id);
    scrollToSection("booking");
  };

  // Keep the chosen service when it also fits the new mode; otherwise the
  // panel falls back to that mode's first service.
  const changeMode = (next: BookingMode) => {
    setMode(next);
    if (!servicesForMode(lawyer.services, next).some((item) => item.id === serviceId)) {
      setServiceId(null);
    }
  };

  return (
    <>
      <LawyerPageHero lawyer={lawyer} showBreadcrumb={!preview} />

      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <LawyerPageDetails lawyer={lawyer} onChooseService={chooseService} />

        {/* Sticky under the 4rem site header. When the panel is taller than
            the screen it scrolls by itself (overscroll-contain keeps the
            wheel from moving the page), like the sample page's form. */}
        <aside
          id="booking"
          className="scroll-mt-20 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:rounded-2xl lg:[scrollbar-width:thin]"
        >
          <LawyerBookingPanel
            lawyer={lawyer}
            mode={mode}
            serviceId={serviceId}
            onModeChange={changeMode}
            onServiceChange={setServiceId}
            preview={preview}
            loadAvailability={loadAvailability}
            prefill={prefill}
          />
        </aside>
      </div>

      <LawyerReviewsSection lawyer={lawyer} />
      {!preview && <RelatedLawyersSection lawyer={lawyer} />}
    </>
  );
}
