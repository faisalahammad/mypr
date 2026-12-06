import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/feed', '/settings', '/login'],
    },
    sitemap: 'https://mypr.pro.bd/sitemap.xml',
  }
}
