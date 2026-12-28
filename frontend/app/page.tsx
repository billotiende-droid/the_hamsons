import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ResultPanel } from '@/components/explore/result-panel'
import { ServiceNotice } from '@/components/service-notice'
import { loadAnswer } from '@/lib/api/answer'
import { loadFromApi } from '@/lib/api/server'
import { exploreHref } from '@/lib/explore/query'
import { RESEARCH_FILTERS } from '@/lib/explore/suggestions'
import { formatCount, formatDate, formatRule } from '@/lib/format'
import { researchReceipt } from '@/lib/receipt'
import { siteConfig } from '@/lib/site'

export const metadata: Metadata = {
  title: { absolute: 'The Hamsons — Clinical data platform' },
  description: siteConfig.description,
  alternates: { canonical: '/' },
}

const EXPLORE_RESEARCH_QUESTION = {
  id: 'explore-research',
  label: 'Open it in the explorer',
  detail: 'Without the age and date rules, so the count can differ',
  href: exploreHref(RESEARCH_FILTERS),
}

export default async function HomePage() {
  const loaded = await loadFromApi((api) => loadAnswer(api, () => api.getResearchQuestion()))
  if (!loaded.ok) return <ServiceNotice problem={loaded.problem} />
  const { answer: research, meta, report } = loaded.data
  const files = Object.entries(report.files)
  const rowsKept = files.reduce((sum, [, file]) => sum + file.kept, 0)

  return (
    <main id="content">
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-12">
          <div>
            <p className="eyebrow">Clinical data platform</p>
            <h1 className="display-title mt-4">Ask the record a question. Get a count you can defend.</h1>
            <p className="lede mt-5 max-w-xl">
              The Hamsons counts patients in clinical records. You choose the filters; the platform returns a number,
              or withholds it when the group is too small to protect.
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
            <p className="meta mt-6">No patient records leave the counting service. All patients are synthetic.</p>
          </div>

          <div className="lg:pl-2">
            <ResultPanel
              question={research.question}
              result={research.result}
              followUps={[EXPLORE_RESEARCH_QUESTION]}
              receipt={researchReceipt(research.question, research.result, loaded.data)}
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
                Build a question from a diagnosis, a drug and a lab result. No code to write, and no access to rows.
              </p>
            </article>
            <article className="border-t border-line pt-5">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">Counts, not records</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                Every answer is a number of patients. Their records stay inside the counting service.
              </p>
            </article>
            <article className="border-t border-line pt-5">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">Refusals, not errors</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                When fewer than {meta.minimum_count} patients match, the count is withheld and the reason is shown. A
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
                What is in the {meta.is_sample ? 'invented sample' : 'dataset'} today
              </h2>
            </div>
            <Link href="/quality" className="link-action text-sm">
              See data quality
            </Link>
          </div>

          <dl className="mt-8 grid gap-8 border-t border-line pt-8 sm:grid-cols-3">
            <div>
              <dt className="eyebrow">Patients</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                {formatCount(report.files.patients?.kept ?? 0)}
              </dd>
              <dd className="mt-1 text-sm text-ink-muted">synthetic patients</dd>
            </div>
            <div>
              <dt className="eyebrow">Rows</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                {formatCount(rowsKept)}
              </dd>
              <dd className="mt-1 text-sm text-ink-muted">kept after cleaning</dd>
            </div>
            <div>
              <dt className="eyebrow">Published</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                {formatDate(meta.published_at)}
              </dd>
              <dd className="mt-1 text-sm text-ink-muted">current dataset</dd>
            </div>
          </dl>

          <div className="solid-card mt-8 overflow-hidden">
            <div className="overflow-x-auto px-5 sm:px-8">
              <table className="data-table min-w-[32rem]">
                <caption className="sr-only">Rows read and kept from each source file</caption>
                <thead>
                  <tr>
                    <th scope="col">File</th>
                    <th scope="col">Rows read</th>
                    <th scope="col">Rows kept</th>
                    <th scope="col">Rows rejected</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map(([name, file]) => (
                    <tr key={name}>
                      <th
                        scope="row"
                        className="py-3.5 pr-4 text-left font-sans text-sm font-medium normal-case tracking-normal text-ink"
                      >
                        {formatRule(name)}
                      </th>
                      <td className="tabular-nums">{formatCount(file.read)}</td>
                      <td className="tabular-nums">{formatCount(file.kept)}</td>
                      <td className="tabular-nums">{formatCount(file.read - file.kept)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
                  The research question at the top of this page is one example. Yours takes about a minute to build.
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
