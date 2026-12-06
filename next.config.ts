import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Put title and meta tags in <head> for every client, not only the default
  // bot list, so link previews and AI crawlers always see them
  htmlLimitedBots: /.*/,
};

export default nextConfig;
