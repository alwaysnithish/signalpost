/** @type {import('next').NextConfig} */
module.exports = {
  experimental: { serverComponentsExternalPackages: ['sharp', 'pg', 'ws', 'https-proxy-agent'] },
  // Temporary: skips type errors that come from mismatched Node/TypeScript type packages.
  typescript: { ignoreBuildErrors: true },
};
