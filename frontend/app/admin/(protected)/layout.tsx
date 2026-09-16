"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  BrainCircuit,
  ChevronsUpDown,
  LayoutDashboard,
  Scale,
  Users as UsersIcon,
  FileText,
  LogOut,
  User as UserIcon,
} from "lucide-react";

import { useAuthStore } from "@/store/auth-store";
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
  const logout = useAuthStore((state) => state.logout);
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();
  // A confirmation dialog before logging out — avoids accidentally
  // clicking "Log out" right in the dropdown menu (next to "Profile")
  // and instantly losing the current session.
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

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

  if (!hasHydrated || !user || user.role !== "admin") {
    return null;
  }

  const handleLogout = () => {
    logout();
    router.push("/admin/login");
  };

  const userName = user.name || t("common.user");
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
            <div className="bg-primary p-1.5 rounded-lg">
              <Scale className="text-primary-foreground w-5 h-5" />
            </div>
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
                    onClick={() => router.push("/profile")}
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
          <div className="ml-auto">
            <HeaderMenu />
          </div>
        </header>
        <div className="flex-1 p-6 overflow-y-auto">{children}</div>
      </SidebarInset>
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
