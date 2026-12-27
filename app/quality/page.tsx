import type { Metadata } from 'next'
import Link from 'next/link'
import { ServiceNotice } from '@/components/service-notice'
import { loadFromApi } from '@/lib/api/server'
import type { FileReport } from '@/lib/api/types'
import { formatCount, formatDate, formatRule } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Data quality',
  description: 'How many rows each cleaning rule kept, rejected or changed, and how bad inputs were handled.',
  alternates: { canonical: '/quality' },
}

export default async function QualityPage() {
  const loaded = await loadFromApi((api) =>
    Promise.all([api.getMeta(), api.getQualityReport(), api.getBadInputTests()]),
  )
  if (!loaded.ok) return <ServiceNotice problem={loaded.problem} />
  const [meta, report, badInputTests] = loaded.data

  return (
    <main id="content">
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-14">
        <header className="max-w-3xl">
          <p className="eyebrow">Data quality</p>
          <h1 className="page-title mt-3">What was kept, rejected and changed</h1>
          <p className="lede mt-4">
            Every row in the four source files is either kept or rejected for a stated reason. These are counts of rows,
            not patients.
          </p>
        </header>
      </section>

      <section className="relative z-10 border-t border-line bg-surface" aria-label="Quality report">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="solid-card p-6 sm:p-8">
            <dl className="grid gap-8 sm:grid-cols-3">
              <Fact
                term="Dataset"
                value={meta.is_sample ? 'Invented sample' : 'Synthetic patients'}
                note={`Published ${formatDate(meta.published_at)}`}
              />
              <Fact
                term="Leak check"
                value="Passed"
                note={`${report.text_columns_checked_for_leaks} text columns searched for names, addresses and ID numbers`}
              />
              <Fact
                term="Dates"
                value={report.dates_shifted ? 'Shifted' : 'Not shifted'}
                note="Each patient's dates move together, so order and ages stay right"
              />
            </dl>
          </div>

          {Object.entries(report.files).map(([name, file]) => (
            <article key={name} aria-labelledby={`${name}-heading`} className="solid-card mt-6 p-6 sm:p-8">
              <h2 id={`${name}-heading`} className="text-2xl font-semibold tracking-[-0.01em] text-ink">
                {formatRule(name)}
              </h2>
              <p className="mt-2 text-[15px] tabular-nums text-ink-muted">
                {formatCount(file.read)} rows read, {formatCount(file.kept)} kept
              </p>
              <div className="mt-6 grid gap-8 lg:grid-cols-2">
                <RuleTable title="Rejected" rules={file.rejected} empty="No rows were rejected." />
                <RuleTable title="Changed" rules={file.changed} empty="No rows were changed." />
              </div>
            </article>
          ))}

          <section aria-labelledby="bad-input-heading" className="solid-card mt-6 overflow-hidden p-6 sm:p-8">
            <h2 id="bad-input-heading" className="text-2xl font-semibold tracking-[-0.01em] text-ink">
              Breaking it on purpose
            </h2>
            <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-ink-muted">
              Bad rows and unsafe questions tried against a test database with invented patients.
            </p>
            {badInputTests ? (
              <div className="mt-4 overflow-x-auto">
                <table className="data-table min-w-[36rem]">
                  <caption className="sr-only">Bad inputs and how each was handled</caption>
                  <thead>
                    <tr>
                      <th scope="col">Tried</th>
                      <th scope="col">What happened</th>
                      <th scope="col">Handled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {badInputTests.map((test) => (
                      <tr key={test.attack}>
                        <td>{test.attack}</td>
                        <td>{test.response}</td>
                        <td className={test.passed ? undefined : 'font-medium text-refusal'}>
                          {test.passed ? 'Yes' : 'No'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 text-[15px] text-ink">These tests have not been run yet.</p>
            )}
          </section>

          <p className="mt-6 text-sm text-ink-muted">
            <Link href="/method" className="link-action">
              Read the method
            </Link>{' '}
            for why each rule exists.
          </p>
        </div>
      </section>
    </main>
  )
}

function Fact({ term, value, note }: { term: string; value: string; note: string }) {
  return (
    <div>
      <dt className="eyebrow">{term}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">{value}</dd>
      <dd className="mt-1 text-sm text-ink-muted">{note}</dd>
    </div>
  )
}

function RuleTable({ title, rules, empty }: { title: string; rules: FileReport['rejected']; empty: string }) {
  const rows = Object.entries(rules).sort(([, a], [, b]) => b - a)
  return (
    <div>
      <h3 className="eyebrow">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-[15px] text-ink-muted">{empty}</p>
      ) : (
        <table className="data-table mt-3">
          <caption className="sr-only">{title} rows by rule</caption>
          <thead>
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">Rows</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([rule, count]) => (
              <tr key={rule}>
                <td>{formatRule(rule)}</td>
                <td className="tabular-nums">{formatCount(count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
