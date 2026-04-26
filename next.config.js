/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Xero Node SDK depends on some Node built-ins; keep it server-only
  experimental: {
    serverComponentsExternalPackages: ["xero-node"],
  },
};

module.exports = nextConfig;
