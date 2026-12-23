import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  redirects: async () => [
    { source: "/index.html", destination: "/", permanent: true },
  ],
  headers: async () => [
    {
      source: "/((?!_next/static/).*)",
      headers: [
        { key: "Cache-Control", value: "no-store" },
        { key: "CDN-Cache-Control", value: "no-store" },
        { key: "Vercel-CDN-Cache-Control", value: "no-store" },
      ],
    },
  ],
};

export default nextConfig;
