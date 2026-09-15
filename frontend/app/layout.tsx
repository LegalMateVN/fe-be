import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { LocaleEffect } from "@/components/locale-effect";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
});

export const metadata: Metadata = {
  title: "Legal AI Chatbot",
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
      <body className="min-h-full flex flex-col overflow-x-hidden">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <LocaleEffect />
          <TooltipProvider>{children}</TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
