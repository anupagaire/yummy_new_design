/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: process.env.NODE_ENV === "development",
    qualities: [75, 90], 
    remotePatterns: [
       {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '8000',
        pathname: '/mediafiles/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '8000',
        pathname: '/mediafiles/**',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
      {
        protocol: 'https',
        hostname: 'restaurant.devrajsah.com.np',
        pathname: '/**',
      },
    ],
  },

  async redirects() {
    return [
      {
        source: '/:path*', // Matches all pages on the site
        has: [
          {
            type: 'host',
            // This is the version you want to redirect AWAY from (www)
            value: 'www.yummynepal.com',
          },
        ],
        destination: 'https://yummynepal.com/:path*',
        permanent: true, // This makes it a 301 Permanent Redirect
      },
    ];
  },
};

module.exports = nextConfig;

// Only initialize OpenNext Cloudflare adapter in development (or when deployed to Cloudflare).
// On a VPS deployment this import is unnecessary and adds startup overhead.
if (process.env.CLOUDFLARE || process.env.NODE_ENV === 'development') {
  import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev()).catch(() => {});
}
