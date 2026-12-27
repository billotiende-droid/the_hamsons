import type { Metadata } from 'next'
import Link from 'next/link'
import type { QualityMeasure } from '@/lib/api/types'
import { loadQuality } from '@/lib/api/server'
import { formatCount, formatDate, formatDecimal, formatMonth, formatPercent } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Data quality',
  description:
    'Freshness, completeness and known gaps for every source that feeds The Hamsons record: primary care, hospital episodes, prescribing, laboratory results and death registrations.',
  alternates: { canonical: '/quality' },
}

function formatMeasure(measure: QualityMeasure): string {
  if (measure.unit === '%') return `${formatDecimal(measure.value, 1)}%`
  if (measure.unit === 'days') return `${formatCount(measure.value)} days`
  return formatCount(measure.value)
}

export default async function QualityPage() {
  const report = await loadQuality()
  const primaryCare = report.sources.find((source) => source.id === 'primary-care') ?? report.sources[0]
  const latestRefresh = [...report.sources].sort((a, b) => b.refreshedAt.localeCompare(a.refreshedAt))[0]

  return (
    <main id="content">
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-14">
        <header className="max-w-3xl">
          <p className="eyebrow">Data quality</p>
          <h1 className="page-title mt-3">What the record holds, and how current it is</h1>
          <p className="lede mt-4">
            {report.sources.length} sources feed the record. Each is refreshed on its own schedule; the figures below
            state what arrived, when, and what is known to be missing.
          </p>
        </header>
      </section>

      <section className="relative z-10 border-t border-line bg-surface" aria-label="Quality report">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="solid-card p-6 sm:p-8">
            <dl className="grid gap-8 sm:grid-cols-3">
              <div>
                <dt className="eyebrow">Registered population</dt>
                <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                  {primaryCare ? formatCount(primaryCare.people) : '—'}
                </dd>
                <dd className="mt-1 text-sm text-ink-muted">people in primary care</dd>
              </div>
              <div>
                <dt className="eyebrow">Most recent refresh</dt>
                <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                  {latestRefresh ? formatDate(latestRefresh.refreshedAt) : '—'}
                </dd>
                <dd className="mt-1 text-sm text-ink-muted">{latestRefresh ? latestRefresh.name : 'No source reported'}</dd>
              </div>
              <div>
                <dt className="eyebrow">Report generated</dt>
                <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                  {formatDate(report.generatedAt)}
                </dd>
                <dd className="mt-1 text-sm text-ink-muted">Method version {report.methodVersion}</dd>
              </div>
            </dl>
          </div>

          <div className="solid-card mt-6 overflow-hidden">
            <div className="overflow-x-auto px-5 sm:px-8">
              <table className="data-table min-w-[46rem]">
                <caption className="sr-only">
                  Sources feeding the record, with coverage, refresh date, completeness and number of people
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">Coverage</th>
                    <th scope="col">Last refreshed</th>
                    <th scope="col">Completeness</th>
                    <th scope="col">People</th>
                  </tr>
                </thead>
                <tbody>
                  {report.sources.map((source, index) => (
                    <tr key={source.id}>
                      <th
                        scope="row"
                        className={`py-4 pr-4 text-left align-top font-sans text-[15px] font-medium normal-case tracking-normal ${index === report.sources.length - 1 ? 'border-b-0' : ''}`}
                      >
                        <a href={`#${source.id}`} className="link-action text-[15px]">
                          {source.name}
                        </a>
                      </th>
                      <td className="tabular-nums">
                        {formatMonth(source.coverageStart)} – {formatMonth(source.coverageEnd)}
                      </td>
                      <td className="tabular-nums">{formatDate(source.refreshedAt)}</td>
                      <td className="tabular-nums">{formatPercent(source.completeness)}</td>
                      <td className="tabular-nums">{formatCount(source.people)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {report.sources.map((source) => (
            <article
              key={source.id}
              id={source.id}
              aria-labelledby={`${source.id}-heading`}
              className="solid-card mt-6 scroll-mt-24 p-6 sm:p-8"
            >
              <div className="flex flex-col gap-2 md:flex-row md:items-baseline md:justify-between">
                <h2 id={`${source.id}-heading`} className="text-2xl font-semibold tracking-[-0.01em] text-ink">
                  {source.name}
                </h2>
                <p className="meta">Refreshed {formatDate(source.refreshedAt)}</p>
              </div>
              <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-ink-muted">{source.description}</p>

              <dl className="mt-6 grid gap-6 border-t border-line pt-6 sm:grid-cols-3">
                <div>
                  <dt className="eyebrow">Coverage</dt>
                  <dd className="mt-1 text-[15px] tabular-nums text-ink">
                    {formatMonth(source.coverageStart)} – {formatMonth(source.coverageEnd)}
                  </dd>
                </div>
                <div>
                  <dt className="eyebrow">People</dt>
                  <dd className="mt-1 text-[15px] tabular-nums text-ink">{formatCount(source.people)}</dd>
                </div>
                <div>
                  <dt className="eyebrow">Records</dt>
                  <dd className="mt-1 text-[15px] tabular-nums text-ink">{formatCount(source.records)}</dd>
                </div>
              </dl>

              <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                <div>
                  <h3 className="eyebrow">Measures</h3>
                  <table className="data-table mt-3">
                    <caption className="sr-only">{source.name} quality measures</caption>
                    <thead>
                      <tr>
                        <th scope="col">Measure</th>
                        <th scope="col">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {source.measures.map((measure) => (
                        <tr key={measure.label}>
                          <td>
                            {measure.label}
                            {measure.note ? <span className="mt-1 block text-sm text-ink-muted">{measure.note}</span> : null}
                          </td>
                          <td className="whitespace-nowrap tabular-nums">{formatMeasure(measure)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div>
                  <h3 className="eyebrow">Known gaps</h3>
                  <ul className="mt-3 divide-y divide-line border-y border-line">
                    {source.gaps.map((gap) => (
                      <li key={gap} className="py-3 text-[15px] leading-relaxed text-ink">
                        {gap}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}

          <section aria-labelledby="quality-notes" className="solid-card mt-6 p-6 sm:p-8">
            <h2 id="quality-notes" className="text-2xl font-semibold tracking-[-0.01em] text-ink">
              How to read these figures
            </h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {report.notes.map((note) => (
                <li key={note} className="py-3 text-[15px] leading-relaxed text-ink">
                  {note}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-ink-muted">
              Method version {report.methodVersion}.{' '}
              <Link href="/method" className="link-action">
                Read the method
              </Link>{' '}
              for how completeness affects a count, and what is never released.
            </p>
          </section>
        </div>
      </section>
    </main>
  )
}
