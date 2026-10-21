"use client";

import { Bot, CalendarCheck, MessagesSquare, UserRoundSearch } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { lawyersHref } from "@/components/site/site-header";
import { useTranslation } from "@/hooks/use-translation";
import { useAuthStore } from "@/store/auth-store";
import { useComingSoonStore } from "@/store/coming-soon-store";

// Mounted once by SiteShell; opened through useComingSoonStore.show().
export function ComingSoonDialog() {
  const feature = useComingSoonStore((state) => state.feature);
  const hide = useComingSoonStore((state) => state.hide);
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const { t } = useTranslation();

  // Lawyers and admins don't use the AI chat (see ChatWidget).
  const canUseAssistant = !user || user.role === "user";
  const Icon = feature === "booking" ? CalendarCheck : MessagesSquare;

  return (
    <Dialog open={feature !== null} onOpenChange={(open) => !open && hide()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="items-center text-center sm:items-center sm:text-center">
          <span className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Icon className="size-7" />
          </span>
          <DialogTitle>{t("comingSoon.title")}</DialogTitle>
          <DialogDescription className="text-pretty">
            {feature === "booking"
              ? t("comingSoon.booking")
              : t("comingSoon.instant")}{" "}
            {t("comingSoon.hint")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              hide();
              router.push(lawyersHref());
            }}
          >
            <UserRoundSearch />
            {t("site.allLawyers")}
          </Button>
          {canUseAssistant && (
            <Button
              onClick={() => {
                hide();
                router.push("/assistant");
              }}
            >
              <Bot />
              {t("home.ctaAiTitle")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
