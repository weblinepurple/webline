import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // Racine = dossier du projet (évite que Next remonte vers un package-lock.json parent)
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
