export const ROUTES = {
  home: '/',
  explore: '/explore',
  quality: '/quality',
  method: '/method',
} as const

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL
  if (explicit) return explicit.replace(/\/+$/, '')
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (production) return `https://${production}`
  const preview = process.env.VERCEL_URL
  if (preview) return `https://${preview}`
  return 'http://localhost:3000'
}

export const siteConfig = {
  name: 'The Hamsons',
  shortName: 'Hamsons',
  description:
    'The Hamsons counts people in linked clinical records. Every answer is a rounded count, or a refusal when a cohort is too small to protect the people in it.',
  url: resolveSiteUrl(),
  locale: 'en_GB',
} as const
