import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost"],
  // Emits a minimal, self-contained server (.next/standalone) instead of
  // requiring node_modules at runtime — keeps the Docker production image small.
  output: "standalone",
};

export default nextConfig;
