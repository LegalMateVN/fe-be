"use client";

import { ArrowRight, Bot, CalendarCheck, ChevronDown, CircleHelp, LayoutDashboard, ListOrdered, LogOut, Menu, MessageSquare, Scale, User as UserIcon, UserRoundSearch, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { HeaderMenu } from "@/components/header-menu";
import { practiceAreaIcon, practiceAreaName } from "@/components/home/home-shared";
import { NotificationBell } from "@/components/notification-bell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useTranslation } from "@/hooks/use-translation";
import { homePathFor, loginPathFor } from "@/lib/portal";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import {
  selectUnreadMessages,
  useRealtimeStore,
} from "@/store/realtime-store";
import { useChatWidgetStore } from "@/store/chat-widget-store";
import { usePracticeAreaStore } from "@/store/practice-area-store";

export const LAWYER_REGISTER_HREF = "/lawyer/register";

// The lawyer search page, optionally filtered by practice area.
export function lawyersHref(areaSlug?: string): string {
  return areaSlug ? `/lawyers?area=${areaSlug}` : "/lawyers";
}

// The search filtered to lawyers who can take an instant consultation now.
export const INSTANT_LAWYERS_HREF = "/lawyers?now=1";

// White-on-red controls for the header bar.
const BAR_LINK =
  "inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-white/90 transition-colors hover:bg-white/15 hover:text-white data-popup-open:bg-white/15";
const BAR_ICON_BUTTON =
  "text-white/90 hover:bg-white/15 hover:text-white aria-expanded:bg-white/15 aria-expanded:text-white";

export function SiteHeader({ compact = false }: { compact?: boolean }) {
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const logout = useAuthStore((state) => state.logout);
  // Kept current by the realtime store: a hint, a reconnect or its poll
  // timer refreshes it (phase2-data-model.md §4, realtime).
  const unreadMessages = useRealtimeStore(selectUnreadMessages);
  const openWidget = useChatWidgetStore((state) => state.open);
  const areas = usePracticeAreaStore((state) => state.areas);
  const fetchAreas = usePracticeAreaStore((state) => state.fetchAreas);
  const router = useRouter();
  const pathname = usePathname();
  const { t, locale } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    fetchAreas();
  }, [fetchAreas]);

  // Lawyers and admins don't use the AI chat (see ChatWidget).
  const canUseAssistant = !user || user.role === "user";
  const isOnAssistant = pathname.startsWith("/assistant");
  const userName = user?.name || t("common.user");
  // Lawyers and admins work in their own area; on the public site they
  // only browse, so the menu leads back there instead of to user pages.
  const workspace =
    user?.role === "lawyer"
      ? { href: homePathFor("lawyer"), label: t("site.lawyerArea") }
      : user?.role === "admin"
        ? { href: homePathFor("admin"), label: t("site.adminArea") }
        : null;

  // Users get the full page; guests get the widget's login prompt.
  const handleOpenAssistant = () => {
    setIsMenuOpen(false);
    if (user) {
      router.push("/assistant");
    } else {
      openWidget();
    }
  };

  const handleLogout = () => {
    logout();
    setShowLogoutConfirm(false);
    router.push("/");
  };

  const guideLinks = [
    { href: "/#how-it-works", label: t("site.navHowItWorks"), icon: ListOrdered },
    { href: "/#faq", label: t("site.navFaq"), icon: CircleHelp },
  ];

  return (
    <>
      {!compact && (
        <div className="hidden bg-red-950 text-red-50 md:block">
          <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-6 text-xs">
            <span className="font-medium">{t("site.topBarTagline")}</span>
            {hasHydrated && !user && (
              <span className="inline-flex items-center gap-3 font-medium">
                <Link
                  href={LAWYER_REGISTER_HREF}
                  className="inline-flex items-center gap-1 opacity-90 transition-opacity hover:opacity-100"
                >
                  {t("site.topBarLawyerPrompt")}
                  <span className="underline underline-offset-2">
                    {t("site.topBarLawyerCta")}
                  </span>
                  <ArrowRight className="size-3.5" />
                </Link>
                <span aria-hidden className="h-3 w-px bg-red-50/30" />
                <Link
                  href={loginPathFor("lawyer")}
                  className="opacity-90 transition-opacity hover:opacity-100"
                >
                  {t("site.footerLawyerLogin")}
                </Link>
              </span>
            )}
          </div>
        </div>
      )}

      {/* A fixed brand red rather than bg-primary: the dark theme's primary
          is a light red that white text can't sit on. */}
      <header className="sticky top-0 z-40 bg-red-600 text-white shadow-md shadow-red-950/10 dark:bg-red-800">
        <div
          className={cn(
            "mx-auto flex h-16 items-center gap-2 px-4 sm:px-6",
            compact ? "max-w-none" : "max-w-7xl",
          )}
        >
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="rounded-lg bg-white p-1.5">
              <Scale className="size-5 text-primary" />
            </span>
            <span className="text-lg font-bold">LegalMateVN</span>
          </Link>

          <nav className="ml-6 hidden items-center gap-0.5 lg:flex">
            <DropdownMenu>
              <DropdownMenuTrigger openOnHover delay={80} className={BAR_LINK}>
                {t("site.navPracticeAreas")}
                <ChevronDown className="size-4 opacity-80" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-[560px] p-2">
                <div className="grid grid-cols-2 gap-0.5">
                  {(areas ?? []).map((area) => {
                    const Icon = practiceAreaIcon(area.slug);
                    return (
                      <DropdownMenuItem
                        key={area.id}
                        onClick={() => router.push(lawyersHref(area.slug))}
                        className="h-10 gap-3 px-3"
                      >
                        <Icon className="text-primary" />
                        {practiceAreaName(area, locale)}
                      </DropdownMenuItem>
                    );
                  })}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => router.push(lawyersHref())}
                  className="h-10 justify-center font-medium text-primary"
                >
                  {t("site.allLawyers")}
                  <ArrowRight />
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Link href={lawyersHref()} className={BAR_LINK}>
              {t("site.navLawyers")}
            </Link>

            {canUseAssistant && (
              <button
                type="button"
                onClick={handleOpenAssistant}
                className={cn(BAR_LINK, isOnAssistant && "bg-white/15")}
              >
                <Bot className="size-4" />
                {t("site.navAssistant")}
              </button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger openOnHover delay={80} className={BAR_LINK}>
                {t("site.navGuide")}
                <ChevronDown className="size-4 opacity-80" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-60">
                {guideLinks.map(({ href, label, icon: Icon }) => (
                  <DropdownMenuItem
                    key={href}
                    onClick={() => router.push(href)}
                    className="h-10 gap-3 px-3"
                  >
                    <Icon className="text-primary" />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <HeaderMenu triggerClassName={BAR_ICON_BUTTON} />
            {hasHydrated && user && (
              <NotificationBell triggerClassName={BAR_ICON_BUTTON} />
            )}

            {hasHydrated && !user && (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Link
                  href="/login"
                  className={cn(buttonVariants({
                    variant: "ghost",
                    className: cn("h-9 px-3", BAR_ICON_BUTTON),
                  }))}
                >
                  {t("common.loginWord")}
                </Link>
                <Link
                  href="/register"
                  className={cn(buttonVariants({
                    className:
                      "h-9 bg-white px-4 font-semibold text-red-600 hover:bg-white/90",
                  }))}
                >
                  {t("common.registerWord")}
                </Link>
              </div>
            )}

            {hasHydrated && user && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      className={cn("h-10 gap-2 px-2", BAR_ICON_BUTTON)}
                    />
                  }
                >
                  <Avatar className="size-7 ring-2 ring-white/40">
                    {user.avatarUrl && (
                      <AvatarImage src={user.avatarUrl} alt={userName} />
                    )}
                    <AvatarFallback className="bg-white text-xs font-bold text-primary">
                      {userName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-36 truncate text-sm font-medium md:inline">
                    {userName}
                  </span>
                  <ChevronDown className="size-4 opacity-80" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  {workspace ? (
                    <DropdownMenuItem
                      onClick={() => router.push(workspace.href)}
                      className="h-9"
                    >
                      <LayoutDashboard />
                      {workspace.label}
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      onClick={() => router.push("/assistant")}
                      className="h-9"
                    >
                      <Bot />
                      {t("site.navAssistant")}
                    </DropdownMenuItem>
                  )}
                  {/* Client pages only: lawyers have their account and
                      wallet in /lawyer, admins in /admin. */}
                  {user.role === "user" && (
                    <>
                      <DropdownMenuItem
                        onClick={() => router.push("/profile")}
                        className="h-9"
                      >
                        <UserIcon />
                        {t("profile.title")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => router.push("/consultations")}
                        className="h-9"
                      >
                        <CalendarCheck />
                        {t("consultations.title")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => router.push("/messages")}
                        className="h-9"
                      >
                        <MessageSquare />
                        {t("chat.inboxTitle")}
                        {unreadMessages > 0 && (
                          <span className="ml-auto rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">
                            {unreadMessages}
                          </span>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => router.push("/wallet")}
                        className="h-9"
                      >
                        <Wallet />
                        {t("wallet.title")}
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => setShowLogoutConfirm(true)}
                    className="h-9"
                  >
                    <LogOut />
                    {t("common.logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <Button
              variant="ghost"
              size="icon"
              className={cn("size-10 lg:hidden", BAR_ICON_BUTTON)}
              onClick={() => setIsMenuOpen(true)}
              aria-label={t("site.openMenu")}
            >
              <Menu className="size-5" />
            </Button>
          </div>
        </div>
      </header>

      <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <SheetContent side="right" className="w-80 overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{t("site.menuTitle")}</SheetTitle>
          </SheetHeader>
          <nav className="flex flex-col gap-1 px-4">
            <Link
              href={lawyersHref()}
              onClick={() => setIsMenuOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-muted"
            >
              <UserRoundSearch className="size-4 text-primary" />
              {t("site.navLawyers")}
            </Link>
            {canUseAssistant && (
              <button
                type="button"
                onClick={handleOpenAssistant}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium hover:bg-muted"
              >
                <Bot className="size-4 text-primary" />
                {t("site.navAssistant")}
              </button>
            )}
            {guideLinks.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-muted"
              >
                <Icon className="size-4 text-primary" />
                {label}
              </Link>
            ))}
            <p className="px-3 pt-4 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t("site.navPracticeAreas")}
            </p>
            <div className="grid grid-cols-2 gap-1">
              {(areas ?? []).map((area) => (
                <Link
                  key={area.id}
                  href={lawyersHref(area.slug)}
                  onClick={() => setIsMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm hover:bg-muted"
                >
                  {practiceAreaName(area, locale)}
                </Link>
              ))}
            </div>
          </nav>
          {hasHydrated && !user && (
            <div className="mt-auto flex flex-col gap-2 border-t border-border p-4">
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "outline", className: "h-10" }))}
              >
                {t("common.loginWord")}
              </Link>
              <Link href="/register" className={cn(buttonVariants({ className: "h-10" }))}>
                {t("common.registerWord")}
              </Link>
              <Link
                href={LAWYER_REGISTER_HREF}
                className="pt-1 text-center text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {t("site.topBarLawyerPrompt")} {t("site.topBarLawyerCta")}
              </Link>
              <Link
                href={loginPathFor("lawyer")}
                className="text-center text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {t("site.footerLawyerLogin")}
              </Link>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("common.logoutDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("common.logoutDialogDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleLogout}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t("common.logout")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
