import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ResultPanel } from '@/components/explore/result-panel'
import { loadCatalogue, loadCount, loadQuality } from '@/lib/api/server'
import { getFollowUps } from '@/lib/explore/follow-ups'
import { emptyQuery, toCountRequest } from '@/lib/explore/query'
import { formatCount, formatDate, formatMonth, formatPercent } from '@/lib/format'
import { siteConfig } from '@/lib/site'

export const metadata: Metadata = {
  title: { absolute: 'The Hamsons — Clinical data platform' },
  description: siteConfig.description,
  alternates: { canonical: '/' },
}

const EXAMPLE_QUERY = {
  ...emptyQuery(),
  conditions: ['type-2-diabetes'],
  drugs: ['metformin'],
  age: { min: 40, max: 60 },
}

export default async function HomePage() {
  const [catalogue, quality, exampleResult] = await Promise.all([
    loadCatalogue(),
    loadQuality(),
    loadCount(toCountRequest(EXAMPLE_QUERY)),
  ])
  const exampleFollowUps = getFollowUps(EXAMPLE_QUERY, exampleResult, catalogue)

  const primaryCare = quality.sources.find((source) => source.id === 'primary-care') ?? quality.sources[0]
  const latestRefresh = [...quality.sources].sort((a, b) => b.refreshedAt.localeCompare(a.refreshedAt))[0]
  const totalRecords = quality.sources.reduce((sum, source) => sum + source.records, 0)

  return (
    <main id="content">
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-12">
          <div>
            <p className="eyebrow">Clinical data platform</p>
            <h1 className="display-title mt-4">Ask the record a question. Get a count you can defend.</h1>
            <p className="lede mt-5 max-w-xl">
              The Hamsons counts people in linked clinical records. You choose the criteria; the platform returns a
              rounded number, or withholds it when the cohort is too small to protect.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/explore" className="btn btn-primary">
                Open the explorer
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href="/method" className="btn btn-secondary">
                Read the method
              </Link>
            </div>
            <p className="meta mt-6">No patient-level records leave the counting service.</p>
          </div>

          <div className="lg:pl-2">
            <ResultPanel
              query={EXAMPLE_QUERY}
              result={exampleResult}
              catalogue={catalogue}
              followUps={exampleFollowUps}
            />
          </div>
        </div>
      </section>

      <section className="relative z-10 border-t border-line bg-surface" aria-labelledby="principles-heading">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow">How it works</p>
            <h2
              id="principles-heading"
              className="mt-3 text-balance text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl"
            >
              Built to answer, and built to refuse.
            </h2>
            <p className="mt-4 text-pretty text-lg leading-relaxed text-ink-muted">
              Most questions about a clinical population have an obvious next question. The explorer is arranged so you
              can ask it without writing a query, and so an answer never becomes a way to identify one person.
            </p>
          </div>

          <div className="mt-10 grid gap-x-8 gap-y-8 md:grid-cols-3">
            <article className="border-t border-line pt-5">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">Questions, not queries</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                Assemble a question from coded diagnoses, prescriptions, laboratory results, age and recorded sex. No
                code to write, and no access to rows.
              </p>
            </article>
            <article className="border-t border-line pt-5">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">Counts, not records</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                Every answer is a number of people, rounded to the nearest {catalogue.rounding}. Patient-level data
                stays inside the counting service.
              </p>
            </article>
            <article className="border-t border-line pt-5">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">Refusals, not errors</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                When fewer than {catalogue.threshold} people match, the count is withheld and the reason is shown. A
                refusal is the privacy rule doing its job.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="relative z-10 border-t border-line bg-surface" aria-labelledby="record-heading">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">The record</p>
              <h2 id="record-heading" className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">
                What is in the record today
              </h2>
            </div>
            <Link href="/quality" className="link-action text-sm">
              See data quality
            </Link>
          </div>

          <dl className="mt-8 grid gap-8 border-t border-line pt-8 sm:grid-cols-3">
            <div>
              <dt className="eyebrow">Registered population</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                {primaryCare ? formatCount(primaryCare.people) : '—'}
              </dd>
              <dd className="mt-1 text-sm text-ink-muted">people in primary care</dd>
            </div>
            <div>
              <dt className="eyebrow">Sources</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                {quality.sources.length}
              </dd>
              <dd className="mt-1 text-sm text-ink-muted">linked extracts</dd>
            </div>
            <div>
              <dt className="eyebrow">Most recent refresh</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                {latestRefresh ? formatDate(latestRefresh.refreshedAt) : '—'}
              </dd>
              <dd className="mt-1 text-sm text-ink-muted">
                {latestRefresh ? latestRefresh.name : 'No source reported'}
              </dd>
            </div>
          </dl>

          <div className="solid-card mt-8 overflow-hidden">
            <div className="overflow-x-auto px-5 sm:px-8">
              <table className="data-table min-w-[40rem]">
                <caption className="sr-only">Sources feeding the record, with coverage, refresh date and completeness</caption>
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">Covers</th>
                    <th scope="col">Last refreshed</th>
                    <th scope="col">Completeness</th>
                  </tr>
                </thead>
                <tbody>
                  {quality.sources.map((source) => (
                    <tr key={source.id}>
                      <th
                        scope="row"
                        className="py-3.5 pr-4 text-left font-sans text-sm font-medium normal-case tracking-normal text-ink"
                      >
                        {source.name}
                      </th>
                      <td className="tabular-nums">
                        {formatMonth(source.coverageStart)} – {formatMonth(source.coverageEnd)}
                      </td>
                      <td className="tabular-nums">{formatDate(source.refreshedAt)}</td>
                      <td className="tabular-nums">{formatPercent(source.completeness)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-5 py-3 text-sm text-ink-muted sm:px-8">
              {formatCount(totalRecords)} records held across {quality.sources.length} sources. Completeness is the
              share of records that carry the field a count depends on.
            </p>
          </div>

          <div className="mt-16 rounded-3xl bg-ink px-6 py-10 text-on-ink sm:px-10 sm:py-12">
            <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
              <div className="max-w-xl">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-on-ink-muted">
                  Start now
                </p>
                <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
                  Start with a question you already ask.
                </h2>
                <p className="mt-3 text-pretty text-[15px] leading-relaxed text-on-ink-muted">
                  Adults with type 2 diabetes on metformin is one example, and it is running above on this page. Yours
                  takes about a minute to build.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/explore" className="btn bg-on-ink text-ink hover:opacity-90">
                  Open the explorer
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link href="/quality" className="btn btn-on-ink">
                  Check the data quality
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
