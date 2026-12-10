import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prisma and sharp ship native binaries; keep them out of the server bundle.
  serverExternalPackages: ["@prisma/client", "sharp"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // Uploads are streamed through a route handler, not a server action.
    serverActions: { bodySizeLimit: "12mb" },
  },
};

export default nextConfig;
