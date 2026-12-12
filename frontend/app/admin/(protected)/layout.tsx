"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  BadgeCheck,
  BadgePercent,
  Banknote,
  CalendarClock,
  Flag,
  BrainCircuit,
  HelpCircle,
  ThumbsDown,
  ChevronsUpDown,
  LayoutDashboard,
  Settings,
  Star,
  Tags,
  TrendingUp,
  Users as UsersIcon,
  FileText,
  LogOut,
  User as UserIcon,
  Receipt,
  Layers,
  PiggyBank,
  ChartColumn,
  Ticket,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
import { AssistantButton, AssistantOverlay } from "@/components/assistant-overlay";
import { ChatWidget } from "@/components/chat-widget";
import { NotificationBell } from "@/components/notification-bell";
import { logStoreError } from "@/lib/api-error";
import { signOut } from "@/lib/auth-session";
import type { TranslationKey } from "@/lib/i18n/translations";
import { canOpenAdminPage, homePathFor } from "@/lib/portal";
import * as lawyerAdminService from "@/services/lawyer-admin.service";
import { useAuthStore } from "@/store/auth-store";
import { useChatWidgetStore } from "@/store/chat-widget-store";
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
import { DocumentProcessingWidget } from "@/components/document-processing-widget";
import { HeaderMenu } from "@/components/header-menu";
import { useTranslation } from "@/hooks/use-translation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarFooter,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";

type NavItem = {
  href: string;
  icon: LucideIcon;
  label: TranslationKey;
  // Active only on the page itself, not on the pages under it.
  exact?: boolean;
};

const ADMIN_NAV: NavItem[] = [
  { href: "/admin/dashboard", icon: LayoutDashboard, label: "adminLayout.navDashboard", exact: true },
  { href: "/admin/users", icon: UsersIcon, label: "adminLayout.navUsers", exact: true },
  { href: "/admin/lawyers", icon: BadgeCheck, label: "adminLayout.navLawyers" },
  { href: "/admin/consultations", icon: CalendarClock, label: "adminLayout.navConsultations" },
  { href: "/admin/reports", icon: Flag, label: "adminLayout.navReports" },
  { href: "/admin/reviews", icon: Star, label: "adminLayout.navReviews", exact: true },
  { href: "/admin/finance", icon: TrendingUp, label: "adminLayout.navFinance", exact: true },
  { href: "/admin/invoices", icon: Receipt, label: "adminLayout.navInvoices", exact: true },
  { href: "/admin/withdrawals", icon: Banknote, label: "adminLayout.navWithdrawals", exact: true },
  { href: "/admin/withdrawals/batches", icon: Layers, label: "adminLayout.navPayoutBatches" },
  { href: "/admin/finance/promotion", icon: PiggyBank, label: "adminLayout.navPromotionFund" },
  { href: "/admin/finance/voucher-report", icon: ChartColumn, label: "adminLayout.navPromotionReport" },
  { href: "/admin/vouchers", icon: Ticket, label: "adminLayout.navVouchers" },
  { href: "/admin/fee-promotions", icon: BadgePercent, label: "adminLayout.navFeePromotions" },
  { href: "/admin/audit-logs", icon: ScrollText, label: "adminLayout.navAuditLogs", exact: true },
  { href: "/admin/documents", icon: FileText, label: "adminLayout.navDocuments", exact: true },
  { href: "/admin/ai-management", icon: BrainCircuit, label: "adminLayout.navAiManagement", exact: true },
  { href: "/admin/questions", icon: HelpCircle, label: "adminLayout.navQuestions", exact: true },
  { href: "/admin/chat-feedback", icon: ThumbsDown, label: "adminLayout.navChatFeedback", exact: true },
  { href: "/admin/practice-areas", icon: Tags, label: "adminLayout.navPracticeAreas", exact: true },
  { href: "/admin/settings", icon: Settings, label: "adminLayout.navSettings", exact: true },
];

// The accountant's area: the money screens, nothing else.
const ACCOUNTANT_NAV = ADMIN_NAV.filter((item) =>
  canOpenAdminPage("accountant", item.href),
);

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const router = useRouter();
  // The bubble panel's expand button: the same conversation over the
  // whole content area.
  const expandAssistant = useChatWidgetStore((state) => state.expand);
  const pathname = usePathname();
  const { t } = useTranslation();
  // A confirmation dialog before logging out — avoids accidentally
  // clicking "Log out" right in the dropdown menu (next to "Profile")
  // and instantly losing the current session.
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  // Lawyer profiles waiting for review, shown on the "Lawyers" nav item.
  // Refreshed on every navigation, so it drops right after an approval.
  const [pendingLawyerCount, setPendingLawyerCount] = useState(0);
  const isAdmin = user?.role === "admin";
  // A staff member on a page of theirs; anyone else is sent away below.
  const mayView = !!user && canOpenAdminPage(user.role, pathname);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push("/admin/login");
      return;
    }
    // The accountant on an admin-only page (an old link, a typed address)
    // goes to their home; a client or lawyer to theirs.
    if (!canOpenAdminPage(user.role, pathname)) {
      router.replace(homePathFor(user.role));
    }
  }, [hasHydrated, user, router, pathname]);

  useEffect(() => {
    if (!hasHydrated || !isAdmin) return;
    lawyerAdminService
      .getPendingCount()
      .then(setPendingLawyerCount)
      .catch((err) => logStoreError("Failed to load pending lawyer count", err));
  }, [hasHydrated, isAdmin, pathname]);

  if (!hasHydrated || !user || !mayView) {
    return null;
  }

  const handleLogout = async () => {
    await signOut();
    router.push("/admin/login");
  };

  const navItems = isAdmin ? ADMIN_NAV : ACCOUNTANT_NAV;
  const home = homePathFor(user.role);
  const userName = user.name || t("common.user");
  // The AI assistant's full page is an app screen, as in the lawyer
  // portal: the height of the viewport under the header, scrolling inside.
  const onAssistant = pathname.startsWith("/admin/assistant");
  const avatarUrl = user.avatarUrl;
  const avatarChar = userName.charAt(0).toUpperCase();

  return (
    <SidebarProvider
      style={{ "--sidebar-width": "18rem" } as React.CSSProperties}
    >
      <Sidebar>
        <SidebarHeader className="p-0">
          <button
            type="button"
            onClick={() => router.push(home)}
            className="flex items-center gap-3 p-4 h-16 text-left transition-colors hover:bg-accent"
          >
            <BrandMark />
            <span className="font-bold text-lg text-foreground">
              LegalMateVN Admin
            </span>
          </button>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>
              {t(isAdmin ? "adminLayout.groupLabel" : "profile.roleAccountant")}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navItems.map(({ href, icon: Icon, label, exact }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={
                        exact ? pathname === href : pathname.startsWith(href)
                      }
                      render={<Link href={href} />}
                      className="h-10 text-[15px] [&_svg]:size-4.5"
                    >
                      <Icon />
                      <span>{t(label)}</span>
                    </SidebarMenuButton>
                    {href === "/admin/lawyers" && pendingLawyerCount > 0 && (
                      <SidebarMenuBadge
                        data-testid="pending-lawyer-count"
                        className="top-2.5 bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                      >
                        {pendingLawyerCount}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="p-4 border-t border-border">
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
                  <Avatar className="h-8 w-8 rounded-lg">
                    {avatarUrl && <AvatarImage src={avatarUrl} alt={userName} />}
                    <AvatarFallback className="rounded-lg bg-primary text-primary-foreground font-bold text-xs">
                      {avatarChar}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col overflow-hidden text-left">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {userName}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {t(isAdmin ? "profile.roleAdmin" : "profile.roleAccountant")}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side="top" className="min-w-56">
                  <DropdownMenuItem
                    onClick={() => router.push("/admin/account")}
                    className="h-9"
                  >
                    <UserIcon />
                    {t("profile.title")}
                  </DropdownMenuItem>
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
          <span className="font-medium text-sm text-muted-foreground">
            {isAdmin ? "Admin Dashboard" : t("adminLayout.accountantHeader")}
          </span>
          <div className="ml-auto flex items-center gap-1">
            {/* The assistant's own page needs no way to it; the accountant
                has none (it reads all of the platform's data). */}
            {onAssistant || !isAdmin ? null : <AssistantButton />}
            <NotificationBell />
            <HeaderMenu />
          </div>
        </header>
        {onAssistant ? (
          <div className="h-[calc(100svh-3.5rem)] min-h-0">{children}</div>
        ) : (
          // The bottom padding lets a page's last row (a pagination, a
          // form's buttons) scroll clear of the AI bubble in the corner.
          <div className="flex-1 overflow-y-auto p-6 pb-24">{children}</div>
        )}
      </SidebarInset>
      {/* The AI assistant, over the content area or in the bubble's panel:
          everywhere but its own page, where the bubble would sit on the
          composer. */}
      {onAssistant || !isAdmin ? null : (
        <>
          <AssistantOverlay basePath="/admin/assistant" />
          <ChatWidget
            basePath="/admin/assistant"
            onExpand={expandAssistant}
            persistent
          />
        </>
      )}
      {isAdmin && <DocumentProcessingWidget />}

      <AlertDialog
        open={showLogoutConfirm}
        onOpenChange={setShowLogoutConfirm}
      >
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
    </SidebarProvider>
  );
}
