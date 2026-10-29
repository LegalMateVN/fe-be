"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import * as lawyerService from "@/services/lawyer.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type { AvailabilityStatus } from "@/types/lawyer";

// "Ready for an instant consultation" (phase2-data-model.md §4). The
// lawyer being online at all comes from their tabs' heartbeat, which the
// realtime store sends, so this only switches between online and
// available_now; a lawyer whose tabs all closed drops to offline on their
// own and the switch says so.
export function AvailabilityToggle() {
  const { t } = useTranslation();
  // Registering this tab is what lifts the lawyer offline -> online, so
  // read the status once that has happened: reading it on mount can win
  // the race and leave the switch disabled until a reload.
  const registered = useRealtimeStore((state) => state.session !== null);
  const [status, setStatus] = useState<AvailabilityStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const profile = await lawyerService.getMyProfile();
        setStatus(profile.availabilityStatus);
      } catch (caught) {
        logStoreError("lawyer availability", caught);
      }
    })();
  }, [registered]);

  const change = async (next: boolean) => {
    setSaving(true);
    try {
      setStatus(await lawyerService.setAvailableNow(next));
      setError(null);
    } catch (caught) {
      logStoreError("lawyer availability", caught);
      setError(t("lawyerPresence.updateFailed"));
    } finally {
      setSaving(false);
    }
  };

  if (status === null) return null;

  return (
    <div
      data-testid="availability-toggle"
      className="flex items-start gap-3 rounded-lg border bg-card px-4 py-3"
    >
      <Switch
        checked={status === "available_now"}
        disabled={saving || status === "offline"}
        onCheckedChange={(next) => void change(next)}
        aria-label={t("lawyerPresence.availableNow")}
      />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-medium">
          {t("lawyerPresence.availableNow")}
          {saving && <Loader2 className="ml-2 inline size-3.5 animate-spin" />}
        </p>
        <p className="text-xs text-muted-foreground">
          {status === "offline"
            ? t("lawyerPresence.offline")
            : t("lawyerPresence.availableNowHint")}
        </p>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    </div>
  );
}
