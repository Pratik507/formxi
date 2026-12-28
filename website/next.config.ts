import type { NextConfig } from "next";

const config: NextConfig = {
  // The repo root holds the old static site; keep Next's workspace root here.
  turbopack: { root: __dirname },
  async headers() {
    return [{ source: "/(.*)", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] }];
  },
};

export default config;
