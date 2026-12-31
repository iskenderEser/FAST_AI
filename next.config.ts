import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/fast",
  async redirects() {
    return [
      {
        source: "/",
        destination: "/fast",
        basePath: false,
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
