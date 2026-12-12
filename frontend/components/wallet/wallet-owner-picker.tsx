"use client";

import { AlertCircle, Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as walletService from "@/services/wallet.service";
import type { WalletOwner } from "@/types/wallet";

// The accountant's way to a wallet: the finance page has no user list, so
// the account is found by a few letters of its name or email.
export function WalletOwnerPicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (owner: WalletOwner) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [owners, setOwners] = useState<WalletOwner[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let ignore = false;
    walletService
      .searchWalletOwners(debouncedSearch)
      .then((found) => {
        if (ignore) return;
        setOwners(found);
        setError(null);
      })
      .catch(
        (err: unknown) =>
          !ignore &&
          setError(getApiErrorMessage(err) || t("adminWallet.ownerLoadError")),
      );
    return () => {
      ignore = true;
    };
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, debouncedSearch]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("adminWallet.pickOwnerTitle")}</DialogTitle>
          <DialogDescription>
            {t("adminWallet.pickOwnerHint")}
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adminWallet.pickOwnerPlaceholder")}
            aria-label={t("adminWallet.pickOwnerPlaceholder")}
            className="pl-9"
            maxLength={100}
          />
        </div>

        {error ? (
          <p className="flex items-center gap-1.5 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            {error}
          </p>
        ) : owners === null ? (
          <div className="flex justify-center py-6">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : owners.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("adminWallet.pickOwnerEmpty")}
          </p>
        ) : (
          <ul
            className="max-h-80 divide-y overflow-y-auto rounded-lg border"
            data-testid="wallet-owner-results"
          >
            {owners.map((owner) => (
              <li key={owner.id}>
                <button
                  type="button"
                  onClick={() => onPick(owner)}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {owner.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {owner.email}
                    </span>
                  </span>
                  <Badge variant="outline" className="shrink-0">
                    {t(
                      owner.role === "lawyer"
                        ? "profile.roleLawyer"
                        : "common.user",
                    )}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
