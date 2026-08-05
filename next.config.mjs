/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['playwright'],
    serverActions: {
      bodySizeLimit: '20mb',
    },
  },
};

export default nextConfig;
