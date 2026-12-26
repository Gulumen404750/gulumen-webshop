const { withSentryConfig } = require('@sentry/nextjs')

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    instrumentationHook: true,
    // Keep next-auth / stripe as Node require – avoids webpack inlining process.env at build time
    serverComponentsExternalPackages: ['next-auth', 'otplib', 'qrcode', 'stripe'],
  },
  images: {
    formats: ['image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    remotePatterns: (() => {
      const bunnyHost = (
        process.env.NEXT_PUBLIC_BUNNY_CDN_HOST ||
        process.env.BUNNY_CDN_HOST ||
        'gulumen.b-cdn.net'
      )
        .replace(/^https?:\/\//i, '')
        .replace(/\/+$/, '')
      const region = (process.env.BUNNY_STORAGE_REGION || '').trim().replace(/\.$/, '')
      const patterns = [
        { protocol: 'https', hostname: 'drive.google.com', pathname: '/**' },
        { protocol: 'https', hostname: 'lh3.googleusercontent.com', pathname: '/**' },
        { protocol: 'https', hostname: 'lh4.googleusercontent.com', pathname: '/**' },
        { protocol: 'https', hostname: 'lh5.googleusercontent.com', pathname: '/**' },
        { protocol: 'https', hostname: 'lh6.googleusercontent.com', pathname: '/**' },
        { protocol: 'https', hostname: 'i.imgur.com', pathname: '/**' },
        { protocol: 'https', hostname: 'res.cloudinary.com', pathname: '/**' },
        { protocol: 'https', hostname: 'gulumen.b-cdn.net', pathname: '/**' },
        { protocol: 'https', hostname: bunnyHost, pathname: '/**' },
        { protocol: 'https', hostname: 'storage.bunnycdn.com', pathname: '/**' },
      ]
      if (region) {
        patterns.push({
          protocol: 'https',
          hostname: `${region}.storage.bunnycdn.com`,
          pathname: '/**',
        })
      }
      if (process.env.NODE_ENV !== 'production') {
        patterns.push({ protocol: 'http', hostname: 'localhost', pathname: '/**' })
      }
      return patterns
    })(),
  },
  async rewrites() {
    if (process.env.NODE_ENV !== 'production') return []
    const rawHost =
      process.env.NEXT_PUBLIC_BUNNY_CDN_HOST?.trim() ||
      process.env.BUNNY_CDN_HOST?.trim() ||
      'gulumen.b-cdn.net'
    const cdnHost = rawHost.replace(/^https?:\/\//i, '').replace(/\/+$/, '')
    const folder = (process.env.BUNNY_STORAGE_PATH || 'products').replace(/^\/+|\/+$/g, '')
    if (process.env.LEGACY_UPLOADS_TO_CDN === 'false') return []
    return {
      afterFiles: [
        {
          source: '/uploads/:path*',
          destination: `https://${cdnHost}/${folder}/:path*`,
        },
      ],
    }
  },
  async redirects() {
    return [
      // Angol / generikus termék-URL → hivatalos magyar termékoldal
      {
        source: '/products/:slug',
        destination: '/termek/:slug',
        permanent: false,
      },
      { source: '/termekek', destination: '/shop', permanent: false },
      { source: '/account', destination: '/profil', permanent: false },
      { source: '/account/:path*', destination: '/profil/:path*', permanent: false },
    ]
  },
  async headers() {
    return [
      {
        source: '/admin/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' }],
      },
      {
        source: '/',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }],
      },
    ]
  },
}

const sentryWebpackPluginOptions = {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.SENTRY_DSN,
}

module.exports = process.env.SENTRY_DSN
  ? withSentryConfig(nextConfig, sentryWebpackPluginOptions)
  : nextConfig
