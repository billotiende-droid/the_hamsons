'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const LINKS = [
  { href: '/explore', label: 'Explore' },
  { href: '/quality', label: 'Quality' },
  { href: '/method', label: 'Method' },
] as const

function BrandMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="0.75" y="0.75" width="20.5" height="20.5" rx="6" fill="#0B6B57" />
      <path d="M11 4.5V17.5" stroke="#EAF2EF" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7.25 7.5H14.75M7.25 14.5H14.75" stroke="#EAF2EF" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="11" cy="11" r="1.9" fill="#EAF2EF" stroke="#0B6B57" strokeWidth="1" />
    </svg>
  )
}

export function SiteHeader() {
  const pathname = usePathname()

  return (
    <header className="sticky top-3 z-40 px-3 sm:top-4 sm:px-6">
      <div className="glass mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 rounded-2xl pl-3 pr-1.5 sm:gap-3 sm:pl-5 sm:pr-3">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 rounded-lg py-1 text-ink sm:gap-2.5"
          aria-label="The Hamsons, home"
        >
          <BrandMark />
          <span className="truncate text-[15px] font-semibold tracking-[-0.01em]">The Hamsons</span>
          <span className="meta hidden lg:inline">Clinical data</span>
        </Link>

        <nav aria-label="Primary">
          <ul className="flex items-center gap-0.5">
            {LINKS.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn('nav-link', active && 'bg-surface-raised/70 text-ink')}
                  >
                    {link.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </header>
  )
}
