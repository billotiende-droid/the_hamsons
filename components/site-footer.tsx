import Link from 'next/link'

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <p className="text-[15px] font-semibold tracking-[-0.01em] text-ink">The Hamsons</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Clinical data platform. Counts below the disclosure threshold are withheld, and every released count is
            rounded.
          </p>
        </div>

        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <li>
              <Link href="/explore" className="text-ink-muted hover:text-ink">
                Explore
              </Link>
            </li>
            <li>
              <Link href="/quality" className="text-ink-muted hover:text-ink">
                Data quality
              </Link>
            </li>
            <li>
              <Link href="/method" className="text-ink-muted hover:text-ink">
                Method
              </Link>
            </li>
          </ul>
          <p className="meta mt-4 md:text-right">Method version 2.3</p>
        </nav>
      </div>
    </footer>
  )
}
