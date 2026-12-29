import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // The on-disk dev cache kept serving outdated globals.css after a git pull.
    turbopackFileSystemCacheForDev: false,
  },
};

export default nextConfig;
