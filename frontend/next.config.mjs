/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        // The admin console must never be framed or cached by intermediaries.
        source: '/admin/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
      {
        // Target all standard image/icon files in the public folder
        source: '/(.*).(svg|png|jpg|jpeg|ico|webp)',
        headers: [
          {
            key: 'Cache-Control',
            // Tells the browser to cache the file for 1 year and never revalidate it
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
};

export default nextConfig;