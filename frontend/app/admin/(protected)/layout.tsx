"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  BadgeCheck,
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
} from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
import { AssistantButton, AssistantOverlay } from "@/components/assistant-overlay";
import { ChatWidget } from "@/components/chat-widget";
import { NotificationBell } from "@/components/notification-bell";
import { logStoreError } from "@/lib/api-error";
import { signOut } from "@/lib/auth-session";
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

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push("/admin/login");
      return;
    }
    if (user.role !== "admin") {
      router.push("/");
    }
  }, [hasHydrated, user, router]);

  useEffect(() => {
    if (!hasHydrated || !isAdmin) return;
    lawyerAdminService
      .getPendingCount()
      .then(setPendingLawyerCount)
      .catch((err) => logStoreError("Failed to load pending lawyer count", err));
  }, [hasHydrated, isAdmin, pathname]);

  if (!hasHydrated || !user || user.role !== "admin") {
    return null;
  }

  const handleLogout = async () => {
    await signOut();
    router.push("/admin/login");
  };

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
            onClick={() => router.push("/admin/dashboard")}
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
            <SidebarGroupLabel>{t("adminLayout.groupLabel")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/dashboard"}
                    render={<Link href="/admin/dashboard" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <LayoutDashboard />
                    <span>{t("adminLayout.navDashboard")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/users"}
                    render={<Link href="/admin/users" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <UsersIcon />
                    <span>{t("adminLayout.navUsers")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname.startsWith("/admin/lawyers")}
                    render={<Link href="/admin/lawyers" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <BadgeCheck />
                    <span>{t("adminLayout.navLawyers")}</span>
                  </SidebarMenuButton>
                  {pendingLawyerCount > 0 && (
                    <SidebarMenuBadge
                      data-testid="pending-lawyer-count"
                      className="top-2.5 bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    >
                      {pendingLawyerCount}
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname.startsWith("/admin/consultations")}
                    render={<Link href="/admin/consultations" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <CalendarClock />
                    <span>{t("adminLayout.navConsultations")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname.startsWith("/admin/reports")}
                    render={<Link href="/admin/reports" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <Flag />
                    <span>{t("adminLayout.navReports")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/reviews"}
                    render={<Link href="/admin/reviews" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <Star />
                    <span>{t("adminLayout.navReviews")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/finance"}
                    render={<Link href="/admin/finance" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <TrendingUp />
                    <span>{t("adminLayout.navFinance")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/invoices"}
                    render={<Link href="/admin/invoices" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <Receipt />
                    <span>{t("adminLayout.navInvoices")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/withdrawals"}
                    render={<Link href="/admin/withdrawals" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <Banknote />
                    <span>{t("adminLayout.navWithdrawals")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/documents"}
                    render={<Link href="/admin/documents" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <FileText />
                    <span>{t("adminLayout.navDocuments")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/ai-management"}
                    render={<Link href="/admin/ai-management" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <BrainCircuit />
                    <span>{t("adminLayout.navAiManagement")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/questions"}
                    render={<Link href="/admin/questions" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <HelpCircle />
                    <span>{t("adminLayout.navQuestions")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/chat-feedback"}
                    render={<Link href="/admin/chat-feedback" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <ThumbsDown />
                    <span>{t("adminLayout.navChatFeedback")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/practice-areas"}
                    render={<Link href="/admin/practice-areas" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <Tags />
                    <span>{t("adminLayout.navPracticeAreas")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/settings"}
                    render={<Link href="/admin/settings" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <Settings />
                    <span>{t("adminLayout.navSettings")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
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
                      {t("profile.roleAdmin")}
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
            Admin Dashboard
          </span>
          <div className="ml-auto flex items-center gap-1">
            {/* The assistant's own page needs no way to it. */}
            {onAssistant ? null : <AssistantButton />}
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
      {onAssistant ? null : (
        <>
          <AssistantOverlay basePath="/admin/assistant" />
          <ChatWidget
            basePath="/admin/assistant"
            onExpand={expandAssistant}
            persistent
          />
        </>
      )}
      <DocumentProcessingWidget />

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
