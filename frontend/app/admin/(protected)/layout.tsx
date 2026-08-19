"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Scale,
  Users as UsersIcon,
  FileText,
  LogOut,
  MessageSquare,
} from "lucide-react";

import { useAuthStore } from "@/store/auth-store";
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
            <SidebarGroupLabel>Quản trị</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/users"}
                    render={<Link href="/admin/users" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <UsersIcon />
                    <span>Người dùng</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/admin/documents"}
                    render={<Link href="/admin/documents" />}
                    className="h-10 text-[15px] [&_svg]:size-4.5"
                  >
                    <FileText />
                    <span>Tài liệu</span>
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
                <span>Quay lại Chat</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={handleLogout}
                className="h-10 text-[15px] [&_svg]:size-4.5"
              >
                <LogOut />
                <span>Đăng xuất</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <span className="font-medium text-sm text-muted-foreground">
            Admin Dashboard
          </span>
        </header>
        <div className="flex-1 p-6 overflow-y-auto">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
