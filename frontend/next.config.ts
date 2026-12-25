import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Do not write an AGENTS.md into the repo on every `next dev`.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
