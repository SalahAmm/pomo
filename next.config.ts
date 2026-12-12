import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the Electron shell spawn a self-contained server (see desktop/).
  output: "standalone",
  serverExternalPackages: ["@electric-sql/pglite"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
