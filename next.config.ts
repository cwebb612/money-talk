import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/activity", destination: "/history", permanent: true }];
  },
  async rewrites() {
    return [{ source: "/api/v1/accounts/:id/activity", destination: "/api/v1/accounts/:id/history" }];
  },
};

export default nextConfig;
