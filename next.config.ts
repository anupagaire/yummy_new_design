/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: process.env.NODE_ENV === "development" || !!process.env.CLOUDFLARE,
    qualities: [75, 90], 
    remotePatterns: [
  
      {
        protocol: 'https',
        hostname: 'api.yummynepal.com',
        pathname: '/**',
      },
      
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '8000',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '8000',
        pathname: '/**',
      },
      // CDN / stock images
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
      // Legacy domain
      {
        protocol: 'https',
        hostname: 'restaurant.devrajsah.com.np',
        pathname: '/**',
      },
       {
        protocol: 'https',
        hostname: 'cdn.pixabay.com',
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
  allowedDevOrigins: ['192.168.0.99'],
};

module.exports = nextConfig;

if (process.env.CLOUDFLARE || process.env.NODE_ENV === 'development') {
  import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev()).catch(() => {});
}
