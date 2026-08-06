/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['picsum.photos'],
    qualities: [75, 90], 
    remotePatterns: [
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

  // Redirect the www subdomain to the canonical apex domain.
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
import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
