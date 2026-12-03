import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost"],
  // Emits a minimal, self-contained server (.next/standalone) instead of
  // requiring node_modules at runtime — keeps the Docker production image small.
  output: "standalone",
  // Images are served as they are, never resized on the fly. On the 2-vCPU
  // server the optimizer (/_next/image) now and then never finished one
  // (image, width) pair, and every later request for that pair waited with
  // it until the next restart: banner photos showed on one visit and not the
  // next. Every image is a local file already sized for the page
  // (public/images ≤1920 px, guide shots ~100 KB), so nothing is lost.
  images: { unoptimized: true },
  async redirects() {
    return [
      // The AI chat moved from "/" to "/assistant" when "/" became the
      // public home page — keeps old bookmarks/shared session links working.
      {
        source: "/sessions/:slug",
        destination: "/assistant/sessions/:slug",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
