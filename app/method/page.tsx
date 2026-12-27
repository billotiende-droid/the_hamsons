import type { Metadata } from 'next'
import Link from 'next/link'
import { AGE_GRID, MAX_FILTERS_PER_TYPE } from '@/lib/explore/query'
import {
  COUNT_ROUNDING,
  DISCLOSURE_THRESHOLD,
  METHOD_VERSION,
} from '@/lib/server/catalogue'

export const metadata: Metadata = {
  title: 'Method',
  description:
    `How The Hamsons evaluates a question, why counts below ${DISCLOSURE_THRESHOLD} people are withheld, and what is never released from the clinical record.`,
  alternates: { canonical: '/method' },
}

const SECTIONS = [
  { id: 'what-we-count', title: 'What the platform counts' },
  { id: 'how-a-question-is-evaluated', title: 'How a question is evaluated' },
  { id: 'disclosure-control', title: 'Disclosure control' },
  { id: 'why-refusals-happen', title: 'Why refusals are not errors' },
  { id: 'limitations', title: 'Limitations' },
  { id: 'version', title: 'Version and citation' },
] as const

export default function MethodPage() {
  return (
    <main id="content">
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-14">
        <header className="max-w-3xl">
          <p className="eyebrow">Method · Version {METHOD_VERSION}</p>
          <h1 className="page-title mt-3">How a count is produced, and when it is withheld</h1>
          <p className="lede mt-4">
            This page describes the rules every answer follows. The same rules are applied by the counting service, not
            by the interface, so the browser cannot ask for more than the method allows.
          </p>
        </header>
      </section>

      <section className="relative z-10 border-t border-line bg-surface" aria-label="Method">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14">
            <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
              <p className="eyebrow">On this page</p>
              <ol className="mt-3 border-l border-line pl-4">
                {SECTIONS.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`} className="toc-link">
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <article className="prose-method min-w-0 max-w-prose">
              <h2 id="what-we-count">What the platform counts</h2>
              <p>
                The record links five sources: primary care records, hospital episodes, prescribing and dispensing,
                laboratory results, and death registrations. Together they describe a registered population of people,
                not a set of documents. Every answer is a number of distinct people who satisfy the whole question.
              </p>
              <p>
                The platform does not expose rows. There is no view that lists patients, no export of individuals and no
                free-text search. A question is sent to the counting service; what comes back is one of two outcomes: a
                rounded count, or a refusal.
              </p>
              <p>
                Coverage and freshness differ by source. How current each source is, and what is known to be missing, is
                published on the{' '}
                <Link href="/quality">data quality</Link> page.
              </p>

              <h2 id="how-a-question-is-evaluated">How a question is evaluated</h2>
              <p>
                A question is a set of filters. Filters combine with AND: a person matches only when every condition,
                every drug, the laboratory criterion, the age range and the recorded sex all hold for them at once. Up
                to {MAX_FILTERS_PER_TYPE} conditions and {MAX_FILTERS_PER_TYPE} drugs can be combined with one
                laboratory criterion, one age range and one sex category.
              </p>
              <h3>How each filter is read</h3>
              <ul>
                <li>
                  <strong className="font-semibold">Condition</strong>: a coded diagnosis recorded in primary care or a
                  hospital episode during the coverage period. Problems recorded only in free text do not count.
                </li>
                <li>
                  <strong className="font-semibold">Drug</strong>: at least one dispensing of the drug in the community
                  during the coverage period. Prescriptions that were issued but never dispensed do not count.
                </li>
                <li>
                  <strong className="font-semibold">Laboratory test</strong>: the most recent result for that test in
                  the coverage period meets the comparison. Results without a unit or a numeric value are not counted.
                </li>
                <li>
                  <strong className="font-semibold">Age</strong>: age at the last refresh of the record. Age bounds snap
                  outward to a {AGE_GRID}-year grid, so the address bar, the selects and the count always describe the
                  same range.
                </li>
                <li>
                  <strong className="font-semibold">Sex</strong>: sex as recorded in the primary care record. This is the
                  value in the source; the platform does not infer or complete it.
                </li>
              </ul>
              <p>
                A person is counted once, however many records they have. Deceased patients are reconciled against
                death registrations and are not counted as current.
              </p>

              <h2 id="disclosure-control">Disclosure control</h2>
              <p>
                Two rules apply to every count. They are evaluated inside the counting service, after the matching
                cohort has been established and before anything is sent to the browser.
              </p>
              <ul>
                <li>
                  <strong className="font-semibold">Minimum cohort of {DISCLOSURE_THRESHOLD}.</strong> If fewer than{' '}
                  {DISCLOSURE_THRESHOLD} people match, the count is withheld. The response states that the cohort is
                  below the threshold; it does not distinguish zero from any other number below it.
                </li>
                <li>
                  <strong className="font-semibold">Rounding to the nearest {COUNT_ROUNDING}.</strong> A released count
                  is rounded to the nearest multiple of {COUNT_ROUNDING}. The unrounded number never leaves the
                  counting service.
                </li>
              </ul>

              <div className="mt-6 overflow-x-auto rounded-xl border border-line">
                <table className="data-table min-w-[36rem]">
                  <caption className="sr-only">Outcomes returned by the counting service</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="pl-4">
                        Outcome
                      </th>
                      <th scope="col">Applies when</th>
                      <th scope="col" className="pr-4">
                        What the client receives
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="pl-4 font-medium">Released</td>
                      <td>At least {DISCLOSURE_THRESHOLD} people match.</td>
                      <td className="pr-4">A count rounded to the nearest {COUNT_ROUNDING}, with the method version and a query id.</td>
                    </tr>
                    <tr>
                      <td className="pl-4 font-medium text-refusal">Refused</td>
                      <td>Fewer than {DISCLOSURE_THRESHOLD} people match.</td>
                      <td className="pr-4">No count. The response names the rule that withheld it.</td>
                    </tr>
                    <tr>
                      <td className="pl-4 font-medium">Invalid</td>
                      <td>A filter is outside the catalogue or contradicts another.</td>
                      <td className="pr-4">An error describing the fault. Nothing is evaluated.</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <h3>What is never released</h3>
              <ul>
                <li>Counts below {DISCLOSURE_THRESHOLD} people, whether the true number is zero or not.</li>
                <li>Any row-level or person-level record, in any format.</li>
                <li>Differences that would let two questions be subtracted to recover a small count.</li>
              </ul>

              <h2 id="why-refusals-happen">Why refusals are not errors</h2>
              <p>
                A refusal looks different on purpose. The result panel keeps its frost, states that the count is
                withheld, and offers only follow-up questions that make the cohort larger, such as widening the age
                range or removing a drug filter. An error would mean the platform had failed; a refusal means the
                disclosure rule has worked.
              </p>
              <p>
                Refusals are returned as a normal, successful response from the counting service. A question that has
                been refused can be adjusted and re-run as often as needed. Each attempt is subject to the same rule,
                and a refused attempt never distinguishes between zero people and {DISCLOSURE_THRESHOLD - 1}.
              </p>

              <h2 id="limitations">Limitations</h2>
              <ul>
                <li>
                  Coding varies between practices and between providers. A diagnosis that is written in free text but
                  not coded is invisible to a count.
                </li>
                <li>
                  Laboratory results from independent laboratories are not included, and results without units are
                  excluded from laboratory criteria.
                </li>
                <li>
                  Hospital episodes arrive with a lag, so the most recent weeks are incomplete. The lag is stated for
                  each source on the data quality page.
                </li>
                <li>
                  A count reflects what is recorded during the coverage period, not a clinical assessment of any
                  individual.
                </li>
                <li>
                  Rounded counts are suitable for describing a population or planning a study. They are not a basis for
                  estimating differences of a few people.
                </li>
              </ul>

              <h2 id="version">Version and citation</h2>
              <p>
                This is method version {METHOD_VERSION}. Every result carries its method version and a query id derived
                from the question, so a count can be cited precisely:
              </p>
              <p className="border-l-2 border-action bg-action-soft px-4 py-3 text-[15px]">
                The Hamsons. Explore result <span className="font-mono text-sm">query-id</span>, method v
                {METHOD_VERSION}. Accessed from the explore page.
              </p>
              <p>
                The method changes only when the counting rules or the disclosure thresholds change. A new version
                replaces this page; questions evaluated under an earlier version keep their original method version in
                the record of the result.
              </p>
            </article>
          </div>
        </div>
      </section>
    </main>
  )
}
