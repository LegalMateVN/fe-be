import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost"],
  // Emits a minimal, self-contained server (.next/standalone) instead of
  // requiring node_modules at runtime — keeps the Docker production image small.
  output: "standalone",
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
