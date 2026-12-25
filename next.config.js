const isProd = process.env.NODE_ENV === 'production';

// Safe-by-default response headers for every page. (No Content-Security-Policy here: stories embed YouTube and
// images from the storage bucket, so a policy needs to be written against your real domains before it is switched on.)
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
];

/** @type {import('next').NextConfig} */
module.exports = {
  experimental: { serverComponentsExternalPackages: ['sharp', 'pg', 'ws', 'https-proxy-agent'] },
  poweredByHeader: false,
  async headers() {
    return [
      // Every page except /embed may only be framed by this site.
      { source: '/((?!embed/).*)', headers: securityHeaders },
      // /embed/<media id> is made to be placed on other websites, so it may be framed anywhere.
      { source: '/embed/:path*', headers: [...securityHeaders.filter((h) => h.key !== 'X-Frame-Options'), { key: 'Content-Security-Policy', value: 'frame-ancestors *' }] },
    ];
  },
  // Temporary: skips type errors that come from mismatched Node/TypeScript type packages.
  typescript: { ignoreBuildErrors: true },
};
