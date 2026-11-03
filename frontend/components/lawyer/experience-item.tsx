"use client";

import { Briefcase, GraduationCap, MapPin } from "lucide-react";

import { useTranslation } from "@/hooks/use-translation";
import { formatExperiencePeriod } from "@/lib/lawyer";
import type { LawyerExperience } from "@/types/lawyer";

// One education or work entry: icon, title, organization, workplace address
// and period. The caller wraps it (list row, request draft, change summary)
// and adds its own actions.
export function ExperienceItem({
  experience,
}: {
  experience: Omit<LawyerExperience, "id">;
}) {
  const { t, locale } = useTranslation();
  const period = formatExperiencePeriod(
    experience,
    locale,
    t("lawyerExperience.present"),
  );

  return (
    <>
      <div className="mt-0.5 rounded-md bg-muted p-1.5 text-muted-foreground">
        {experience.type === "education" ? (
          <GraduationCap className="size-4" />
        ) : (
          <Briefcase className="size-4" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{experience.title}</p>
        <p className="text-sm text-muted-foreground">{experience.organization}</p>
        {experience.address && (
          <p className="mt-0.5 flex items-start gap-1 text-xs text-muted-foreground">
            <MapPin className="mt-px size-3.5 shrink-0" />
            <span className="break-words">{experience.address}</span>
          </p>
        )}
        {period && (
          <p className="mt-0.5 text-xs text-muted-foreground">{period}</p>
        )}
      </div>
    </>
  );
}
