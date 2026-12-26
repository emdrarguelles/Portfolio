import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `npm run build` writes the whole site as plain files into out/, for Cloudflare (wrangler.jsonc) or any other host
  output: "export",
  // This folder is the whole app: stops Next.js from picking a folder further up
  turbopack: { root: import.meta.dirname },
  images: {
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
    // Every width in lib/photo-sizes.json
    imageSizes: [48, 96, 256, 376, 384],
    deviceSizes: [640, 1080, 1920],
  },
};

export default nextConfig;
