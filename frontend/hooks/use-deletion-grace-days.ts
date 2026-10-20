import { useEffect, useState } from "react";

import { logStoreError } from "@/lib/api-error";
import * as userService from "@/services/user.service";

// The grace period is backend config (ACCOUNT_DELETION_GRACE_DAYS); fetched
// once per page load and shared by every dialog that states it. null until
// it has loaded.
let cached: Promise<number> | null = null;

export function useDeletionGraceDays(): number | null {
  const [graceDays, setGraceDays] = useState<number | null>(null);

  useEffect(() => {
    cached ??= userService.getDeletionGraceDays();
    let isCurrent = true;
    cached
      .then((days) => isCurrent && setGraceDays(days))
      .catch((err) => {
        cached = null;
        logStoreError("Failed to load the account deletion policy", err);
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  return graceDays;
}
