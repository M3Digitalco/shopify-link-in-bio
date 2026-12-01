/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Keep env files out of the serverless bundle entirely. Values are injected
  // by the platform at build time; shipping the files would risk uploading a
  // real token with the deployment.
  outputFileTracingExcludes: { '*': ['.env', '.env.*', '**/.env*'] },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.shopify.com' },
      // Dev-only sample imagery; harmless to leave in place.
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
};
export default nextConfig;
