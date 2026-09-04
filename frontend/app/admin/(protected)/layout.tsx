"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  BrainCircuit,
  LayoutDashboard,
  Scale,
  Users as UsersIcon,
  FileText,
  LogOut,
  MessageSquare,
} from "lucide-react";

import { useAuthStore } from "@/store/auth-store";
import { DocumentProcessingWidget } from "@/components/document-processing-widget";
import { HeaderMenu } from "@/components/header-menu";
import { useTranslation } from "@/hooks/use-translation";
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

  return (
    <SidebarProvider
      style={{ "--sidebar-width": "18rem" } as React.CSSProperties}
    >
      <Sidebar>
        <SidebarHeader className="p-0">
          <div className="flex items-center gap-3 p-4 h-16">
            <div className="bg-primary p-1.5 rounded-lg">
              <Scale className="text-primary-foreground w-5 h-5" />
            </div>
            <span className="font-bold text-lg text-foreground">
              LegalMateVN Admin
            </span>
          </div>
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
                    isActive={pathname === "/admin/thinking-levels"}
                    render={<Link href="/admin/thinking-levels" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <BrainCircuit />
                    <span>{t("adminLayout.navThinkingLevels")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="p-4 border-t border-border">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href="/" />}
                className="h-10 text-[15px] [&_svg]:size-4.5"
              >
                <MessageSquare />
                <span>{t("adminLayout.backToChat")}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={handleLogout}
                className="h-10 text-[15px] [&_svg]:size-4.5"
              >
                <LogOut />
                <span>{t("common.logout")}</span>
              </SidebarMenuButton>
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
    </SidebarProvider>
  );
}
