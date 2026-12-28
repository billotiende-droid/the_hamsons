import type { Metadata } from 'next'
import Link from 'next/link'
import { ExampleQuestions } from '@/components/explore/example-questions'
import { ExploreWorkspace } from '@/components/explore/explore-workspace'
import { ServiceNotice } from '@/components/service-notice'
import { loadAnswer } from '@/lib/api/answer'
import { loadFromApi } from '@/lib/api/server'
import { exploreKey, parseExploreQuery, toCohortRequest } from '@/lib/explore/query'
import { getFollowUps } from '@/lib/explore/suggestions'
import { exploreReceipt } from '@/lib/receipt'

export const metadata: Metadata = {
  title: 'Explore',
  description: 'Count patients by diagnosis, drug and lab result. Counts under the minimum are withheld.',
  alternates: { canonical: '/explore' },
}

type SearchParams = Record<string, string | string[] | undefined>

export default async function ExplorePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const loaded = await loadFromApi((api) =>
    loadAnswer(api, async (catalog) => {
      const query = parseExploreQuery(params, catalog)
      const request = toCohortRequest(query)
      return { query, result: request ? await api.countCohort(request) : null }
    }),
  )
  if (!loaded.ok) return <ServiceNotice problem={loaded.problem} />
  const { answer, catalog, meta } = loaded.data
  const { query, result } = answer
  const followUps = getFollowUps(query, result?.status === 'refused', catalog)
  // Written here, from the question that was counted, so later edits in the builder can't change it.
  const receipt = result && exploreReceipt(query, result, loaded.data)

  return (
    <main id="content" className="relative">
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-14">
        <header className="max-w-3xl">
          <p className="eyebrow">Explore</p>
          <h1 className="page-title mt-3">Build a question about the patients</h1>
          <p className="lede mt-4">
            Choose filters and the count follows. The question lives in the address bar, so any result can be shared.
          </p>
        </header>

        <ExampleQuestions catalog={catalog} currentKey={exploreKey(query)} />

        <div className="mt-8">
          <ExploreWorkspace catalog={catalog} query={query} result={result} followUps={followUps} receipt={receipt} />
        </div>
      </section>

      <section className="relative z-10 border-y border-line bg-surface" aria-labelledby="how-counts-heading">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
          <h2 id="how-counts-heading" className="text-xl font-semibold tracking-[-0.01em] text-ink">
            How this count is produced
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            <div className="border-t border-line pt-4">
              <p className="eyebrow">Matching</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                A patient must match every filter, on any date. A lab filter matches if any one of their results does.
              </p>
            </div>
            <div className="border-t border-line pt-4">
              <p className="eyebrow">Withholding</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                Counts under {meta.minimum_count} are not shown. The answer never says whether the number was zero.
              </p>
            </div>
            <div className="border-t border-line pt-4">
              <p className="eyebrow">Choices</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                Diagnoses, drugs and lab tests held by fewer than {meta.minimum_count} patients are not listed.{' '}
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
