import type { MetadataRoute } from 'next'
import { getPublicSiteUrl } from '@/lib/public-site-url'

const BASE_URL = getPublicSiteUrl()

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/fizetes',
          '/fizetes/',
          '/kosar',
          '/profil',
          '/regisztracio',
          '/kedvencek',
          '/claim',
          '/claim/',
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  }
}
