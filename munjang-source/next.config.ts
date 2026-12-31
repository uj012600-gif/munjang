import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config) => {
    config.resolve.extensions = [
      ...(config.resolve.extensions || []),
      ".wasm",
    ];

    return config;
  },
};

export default nextConfig;
