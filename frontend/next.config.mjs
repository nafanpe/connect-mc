/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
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