"use client";

import { useTranslation } from "@/hooks/use-translation";
import type { AdminConsultationPerson } from "@/types/consultation";

// "Name · email", marked when the account is deleted — admins see the real
// name either way.
export function AdminPersonText({ person }: { person: AdminConsultationPerson }) {
  const { t } = useTranslation();
  return (
    <>
      {person.name} · {person.email}
      {person.isDeleted && ` (${t("adminConsultations.deleted")})`}
    </>
  );
}
