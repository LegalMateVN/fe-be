"use client";

import { ChevronDown, LogOut, Scale, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { HeaderMenu } from "@/components/header-menu";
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
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/hooks/use-translation";
import { useAuthStore } from "@/store/auth-store";

// The lawyer's own area. Lawyers don't share the user chat UI (see
// app/(chat)/layout.tsx), the same way admins live under /admin.
export default function LawyerLayout({ children }: LayoutProps<"/lawyer">) {
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const logout = useAuthStore((state) => state.logout);
  const router = useRouter();
  const { t } = useTranslation();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push("/login");
      return;
    }
    if (user.role === "admin") {
      router.push("/admin/dashboard");
    } else if (user.role !== "lawyer") {
      router.push("/");
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user || user.role !== "lawyer") {
    return null;
  }

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const userName = user.name || t("common.user");

  return (
    <div className="min-h-dvh bg-muted/40 text-foreground">
      <header className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-4 sm:px-6 lg:px-8">
          <Link href="/lawyer" className="flex items-center gap-2.5">
            <div className="rounded-lg bg-primary p-1.5">
              <Scale className="size-5 text-primary-foreground" />
            </div>
            <span className="text-lg font-bold">LegalMate</span>
            <span className="hidden rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground sm:inline">
              {t("lawyerLayout.badge")}
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <HeaderMenu />
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" className="h-10 gap-2 px-2" />}
              >
                <Avatar className="size-7">
                  {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={userName} />}
                  <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">
                    {userName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden max-w-40 truncate text-sm font-medium sm:inline">
                  {userName}
                </span>
                <ChevronDown className="size-4 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuItem onClick={() => router.push("/profile")} className="h-9">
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
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>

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
    </div>
  );
}
