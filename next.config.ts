import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // pluggy-sdk is a Node-only package; keep it out of the bundle.
  serverExternalPackages: ["pluggy-sdk"],
};

export default nextConfig;
