import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },
  async rewrites() {
    // אמא's birthday game: a static file in /public served at a clean path.
    return [
      { source: "/ima", destination: "/ima.html" },
      // Rosh Hashanah 5787 family greeting, same pattern.
      { source: "/shana", destination: "/shana.html" },
      // Substitution messages demo for Linor (ליהמן); phone numbers ride in the link hash.
      { source: "/mm-demo", destination: "/mm-demo.html" },
    ];
  },
};

export default nextConfig;
