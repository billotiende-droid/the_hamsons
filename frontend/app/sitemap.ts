import type { MetadataRoute } from 'next'
import { ROUTES, siteConfig } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    {
      url: `${siteConfig.url}${ROUTES.home}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 1,
    },
    {
      url: `${siteConfig.url}${ROUTES.explore}`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${siteConfig.url}${ROUTES.quality}`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${siteConfig.url}${ROUTES.method}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ]
}
