import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { CallRinger } from "@/components/consultation/call-ringer";
import { AuthSessionEffect } from "@/components/auth-session-effect";
import { SignedOutDialog } from "@/components/auth/signed-out-dialog";
import { LocaleEffect } from "@/components/locale-effect";
import { RealtimeEffect } from "@/components/realtime-effect";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
});

export const metadata: Metadata = {
  title: "LegalMateVN",
  description: "Trợ lý ảo hỏi đáp pháp luật dựa trên RAG",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // When the virtual keyboard opens on mobile, the layout resizes to the
  // visual viewport instead of keeping its old size and getting
  // pushed/covered — which would otherwise need a pinch zoom to fix.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col overflow-x-clip">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <AuthSessionEffect />
          <LocaleEffect />
          <RealtimeEffect />
          {/* A call has to reach the person on whatever page they are on,
              so the ring lives beside the connection, not in the room. */}
          <CallRinger />
          <TooltipProvider>{children}</TooltipProvider>
          {/* Why the session ended, over whatever page is open. */}
          <SignedOutDialog />
        </ThemeProvider>
      </body>
    </html>
  );
}
