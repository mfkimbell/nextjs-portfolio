import type { NextConfig } from "next";

/** "DEV" only when the .env says APP_ENV=development (or dev); production otherwise. */
const APP_MODE = /^(dev|development)$/i.test(process.env.APP_ENV?.trim() ?? "") ? "DEV" : "PROD";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_MODE: APP_MODE },
  outputFileTracingExcludes: {
    "/api/taipei/photos": ["./public/taipei/**/*"],
  },
  // touchgrass.mitchellkimbell.com is the game's public page. The private reports are at /reports there, and at /touchgrass
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", has: [{ type: "host", value: "touchgrass.mitchellkimbell.com" }], destination: "/touch-grass" },
        { source: "/privacy", has: [{ type: "host", value: "touchgrass.mitchellkimbell.com" }], destination: "/touch-grass/privacy" },
        { source: "/reports", has: [{ type: "host", value: "touchgrass.mitchellkimbell.com" }], destination: "/touchgrass" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
        pathname: "/images-for-twilio/**",
      },
    ],
  },
};

export default nextConfig;
