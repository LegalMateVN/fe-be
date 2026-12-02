"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { BankLogo } from "@/components/wallet/payment-logo";
import { BANKS } from "@/lib/withdrawal";
import * as withdrawalService from "@/services/withdrawal.service";
import type { BankAccount } from "@/types/withdrawal";

interface BankAccountDialogProps {
  // null = closed; a BankAccount edits that one.
  account: BankAccount | null | "new";
  onClose: () => void;
  onSaved: (account: BankAccount) => void;
}

// Save or edit a bank account to be paid out to. The holder's name has to
// match what the bank has, so the dialog says so rather than guessing it
// from the profile.
export function BankAccountDialog({
  account,
  onClose,
  onSaved,
}: BankAccountDialogProps) {
  const { t } = useTranslation();
  const editing = account !== "new" && account !== null ? account : null;
  const [bankCode, setBankCode] = useState(editing?.bankCode ?? "");
  const [accountNumber, setAccountNumber] = useState(
    editing?.accountNumber ?? "",
  );
  const [accountHolderName, setAccountHolderName] = useState(
    editing?.accountHolderName ?? "",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bank = BANKS.find((item) => item.code === bankCode);
  const isValid =
    !!bank && /^[0-9]{6,32}$/.test(accountNumber) && !!accountHolderName.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bank || !isValid) return;
    setError(null);
    setIsSaving(true);
    try {
      const payload = {
        bankCode: bank.code,
        bankName: bank.name,
        accountNumber,
        accountHolderName: accountHolderName.trim().toUpperCase(),
      };
      const saved = editing
        ? await withdrawalService.updateBankAccount(editing.id, payload)
        : await withdrawalService.createBankAccount(payload);
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("bankAccount.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={account !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>
              {t(editing ? "bankAccount.editTitle" : "bankAccount.addTitle")}
            </DialogTitle>
            <DialogDescription>{t("bankAccount.nameHint")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="bank-code">{t("bankAccount.bankLabel")}</Label>
              <Select
                value={bankCode}
                onValueChange={(value) => setBankCode(value ?? "")}
              >
                <SelectTrigger id="bank-code" className="w-full">
                  <SelectValue placeholder={t("bankAccount.bankPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {BANKS.map((item) => (
                    <SelectItem key={item.code} value={item.code}>
                      <span className="flex items-center gap-2">
                        <BankLogo
                          bankCode={item.code}
                          bankName={item.name}
                          className="h-6 w-9"
                        />
                        {item.shortName}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-number">
                {t("bankAccount.numberLabel")}
              </Label>
              <Input
                id="account-number"
                inputMode="numeric"
                autoComplete="off"
                value={accountNumber}
                onChange={(e) =>
                  setAccountNumber(e.target.value.replace(/[^0-9]/g, ""))
                }
                maxLength={32}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-holder">
                {t("bankAccount.holderLabel")}
              </Label>
              <Input
                id="account-holder"
                autoComplete="off"
                value={accountHolderName}
                // Banks print it in capitals: shown that way and saved
                // that way, but kept as typed while typing — rewriting the
                // value on every key breaks a Vietnamese input method
                // (Telex/VNI) in the middle of a word: letters jump and
                // double.
                onChange={(e) => setAccountHolderName(e.target.value)}
                className="uppercase"
                maxLength={255}
              />
            </div>

            {error && (
              <p
                className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!isValid || isSaving}>
              {isSaving && <Loader2 className="size-4 animate-spin" />}
              {t("bankAccount.saveButton")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
