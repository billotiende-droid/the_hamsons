import type { Metadata } from 'next'
import Link from 'next/link'
import { ExampleQuestions } from '@/components/explore/example-questions'
import { ExploreWorkspace } from '@/components/explore/explore-workspace'
import { loadCatalogue, loadCount } from '@/lib/api/server'
import { getFollowUps } from '@/lib/explore/follow-ups'
import { exploreKey, parseExploreQuery, toCountRequest } from '@/lib/explore/query'

export const metadata: Metadata = {
  title: 'Explore',
  description:
    'Build a question about the record and get a governed count. Cohorts smaller than the disclosure threshold are withheld, and released counts are rounded.',
  alternates: { canonical: '/explore' },
}

type SearchParams = Record<string, string | string[] | undefined>

export default async function ExplorePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const catalogue = await loadCatalogue()
  const query = parseExploreQuery(params, catalogue)
  const result = await loadCount(toCountRequest(query))
  const followUps = getFollowUps(query, result, catalogue)

  return (
    <main id="content" className="relative">
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-14">
        <header className="max-w-3xl">
          <p className="eyebrow">Explore</p>
          <h1 className="page-title mt-3">Build a question about the record</h1>
          <p className="lede mt-4">
            Choose criteria and the count follows. The question lives in the address bar, so any result can be shared or
            quoted with its query id.
          </p>
        </header>

        <ExampleQuestions currentKey={exploreKey(query)} />

        <div className="mt-8">
          <ExploreWorkspace catalogue={catalogue} query={query} result={result} followUps={followUps} />
        </div>
      </section>

      <section className="relative z-10 border-y border-line bg-surface" aria-labelledby="how-counts-heading">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
          <h2 id="how-counts-heading" className="text-xl font-semibold tracking-[-0.01em] text-ink">
            How this count is produced
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            <div className="border-t border-line pt-4">
              <p className="eyebrow">Rounding</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                Released counts are rounded to the nearest {catalogue.rounding} people. The unrounded number never leaves
                the counting service.
              </p>
            </div>
            <div className="border-t border-line pt-4">
              <p className="eyebrow">Withholding</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                A cohort smaller than {catalogue.threshold} people is not released. The response says only that it is
                below the threshold, never whether it is zero.
              </p>
            </div>
            <div className="border-t border-line pt-4">
              <p className="eyebrow">Combination</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                Every filter must hold at once. One person can be counted once, and age ranges snap to five-year bounds
                so the URL and the count always agree.{' '}
                <Link href="/method" className="link-action">
                  Read the method
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
