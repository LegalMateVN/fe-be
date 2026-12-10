"use client";

import { Banknote, BookOpen, BotMessageSquare, CalendarCheck, CalendarClock, ChevronsUpDown, ListChecks, LogOut, MessageSquare, PiggyBank, ScrollText, User as UserIcon, UserRound, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { ChatWidget } from "@/components/chat-widget";
import { HeaderMenu } from "@/components/header-menu";
import { IncomingInstantRequest } from "@/components/lawyer/incoming-instant-request";
import { NewLawyerFeeCard } from "@/components/lawyer/new-lawyer-fee-card";
import { ChatDock } from "@/components/messenger/chat-dock";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useLawyerGuard } from "@/hooks/use-lawyer-guard";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/lib/i18n/translations";
import { signOut } from "@/lib/auth-session";
import { loginPathFor } from "@/lib/portal";
import { selectUnreadMessages, useRealtimeStore } from "@/store/realtime-store";
import { LAWYER_GUIDE_INDEX_HREF } from "@/lib/guide";
import { LAWYER_LEGAL_INDEX_HREF } from "@/lib/legal";

// `unread` marks the item that carries the messenger's unread count, so
// the sidebar says the same thing as the client header's menu and the
// floating dock (which this layout hides on the messenger itself).
type NavItem = {
  href: string;
  label: TranslationKey;
  icon: typeof UserRound;
  unread?: true;
};

// Grouped so the next steps (earnings, withdrawals) slot in as new
// groups/items.
const NAV_GROUPS: { label: TranslationKey; items: NavItem[] }[] = [
  {
    label: "lawyerNav.groupConsultations",
    items: [
      { href: "/lawyer/consultations", label: "lawyerNav.consultations", icon: CalendarCheck },
      { href: "/lawyer/messages", label: "chat.inboxTitle", icon: MessageSquare, unread: true },
      { href: "/lawyer/assistant", label: "site.navAssistant", icon: BotMessageSquare },
    ],
  },
  {
    label: "lawyerNav.groupPractice",
    items: [
      { href: "/lawyer/profile", label: "lawyerNav.profile", icon: UserRound },
      { href: "/lawyer/services", label: "lawyerNav.services", icon: ListChecks },
      { href: "/lawyer/schedule", label: "lawyerNav.schedule", icon: CalendarClock },
    ],
  },
  {
    label: "lawyerNav.groupFinance",
    items: [
      { href: "/lawyer/earnings", label: "lawyerNav.earnings", icon: PiggyBank },
      { href: "/lawyer/wallet", label: "wallet.title", icon: Wallet },
      { href: "/lawyer/withdraw", label: "withdrawal.title", icon: Banknote },
    ],
  },
];

// The lawyer portal: its own sign-in page (/lawyer/login) and a sidebar
// layout like /admin, with no way into the public site — that's the
// clients' interface. Lawyers see their public page through the preview
// (/lawyer/preview, opened from the services page).
export default function LawyerLayout({ children }: { children: React.ReactNode }) {
  const user = useLawyerGuard();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();
  // Kept current by the realtime store (hints, reconnects, its poll
  // timer) — the same number the dock and the client header show.
  const unreadMessages = useRealtimeStore(selectUnreadMessages);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  if (!user) return null;

  const handleLogout = async () => {
    await signOut();
    router.push(loginPathFor("lawyer"));
  };

  const userName = user.name || t("common.user");
  const onMessages = pathname.startsWith("/lawyer/messages");
  // The AI assistant's full page is, like the messenger, an app screen:
  // the height of the viewport under the header, scrolling inside.
  const onAssistant = pathname.startsWith("/lawyer/assistant");

  return (
    <SidebarProvider style={{ "--sidebar-width": "17rem" } as React.CSSProperties}>
      <Sidebar>
        <SidebarHeader className="p-0">
          <Link
            href="/lawyer/profile"
            className="flex h-16 items-center gap-3 p-4 transition-colors hover:bg-accent"
          >
            <BrandMark />
            <span className="leading-tight">
              <span className="block text-lg font-bold text-foreground">LegalMateVN</span>
              <span className="block text-xs text-muted-foreground">{t("lawyerNav.portalTitle")}</span>
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          {NAV_GROUPS.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{t(group.label)}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map(({ href, label, icon: Icon, unread }) => (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        isActive={pathname === href || pathname.startsWith(`${href}/`)}
                        render={<Link href={href} />}
                        className="h-10 text-[15px] [&_svg]:size-4.5"
                      >
                        <Icon />
                        <span>{t(label)}</span>
                      </SidebarMenuButton>
                      {unread && unreadMessages > 0 && (
                        <SidebarMenuBadge
                          data-testid="lawyer-nav-unread"
                          className="top-2.5! rounded-full bg-primary px-1.5 font-semibold text-primary-foreground"
                        >
                          {unreadMessages > 9 ? "9+" : unreadMessages}
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter className="border-t border-border p-4">
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuButton
                      size="lg"
                      className="h-auto py-2 data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
                    />
                  }
                >
                  <Avatar className="size-8 rounded-lg">
                    {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={userName} />}
                    <AvatarFallback className="rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                      {userName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col overflow-hidden text-left">
                    <span className="truncate text-sm font-semibold text-foreground">{userName}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {t("profile.roleLawyer")}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side="top" className="min-w-56">
                  <DropdownMenuItem onClick={() => router.push("/lawyer/account")} className="h-9">
                    <UserIcon />
                    {t("profile.title")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => router.push(LAWYER_LEGAL_INDEX_HREF)}
                    className="h-9"
                  >
                    <ScrollText />
                    {t("legal.sectionTitle")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => router.push(LAWYER_GUIDE_INDEX_HREF)}
                    className="h-9"
                  >
                    <BookOpen />
                    {t("guide.title")}
                  </DropdownMenuItem>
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
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger />
          <span className="truncate text-sm font-medium text-muted-foreground">
            {t("lawyerNav.portalTitle")}
          </span>
          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <HeaderMenu />
          </div>
        </header>
        {/* The messenger is its own screen: full width, its own height,
            and it scrolls inside instead of growing the page. */}
        {onMessages ? (
          <div className="min-h-0 flex-1">{children}</div>
        ) : onAssistant ? (
          <div className="h-[calc(100svh-3.5rem)] min-h-0">{children}</div>
        ) : (
          // Full width, like the admin area: tables and cards use the
          // whole content area instead of a centred column. The bottom
          // padding lets a page's last row (a pagination, a form's
          // buttons) scroll clear of the two launchers in the corner.
          <div className="min-w-0 flex-1 p-4 pb-40 sm:p-6 sm:pb-40">
            <NewLawyerFeeCard />
            {children}
          </div>
        )}
      </SidebarInset>
      <IncomingInstantRequest />
      {/* The AI bubble and the messages dock: everywhere but the screens
          that are their full-size versions. Both leave the assistant's
          page alone, where they would sit on its composer. */}
      {onAssistant ? null : (
        <ChatWidget basePath="/lawyer/assistant" persistent />
      )}
      {onMessages || onAssistant ? null : <ChatDock />}

      <AlertDialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("common.logoutDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("common.logoutDialogDescription")}</AlertDialogDescription>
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
    </SidebarProvider>
  );
}
