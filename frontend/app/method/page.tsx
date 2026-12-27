import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Method',
  description: 'How The Hamsons cleans patient records, counts patients, and decides when to withhold a count.',
  alternates: { canonical: '/method' },
}

const SECTIONS = [
  { id: 'what-we-count', title: 'What the platform counts' },
  { id: 'filters', title: 'How filters work' },
  { id: 'research-question', title: 'The research question' },
  { id: 'cleaning', title: 'How the data is cleaned' },
  { id: 'privacy', title: 'How patients are protected' },
  { id: 'limitations', title: 'Limitations' },
] as const

export default function MethodPage() {
  return (
    <main id="content">
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-14">
        <header className="max-w-3xl">
          <p className="eyebrow">Method</p>
          <h1 className="page-title mt-3">How a count is produced, and when it is withheld</h1>
          <p className="lede mt-4">
            The counting service applies these rules, not this website, so a browser cannot ask for more than they allow.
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
                The data comes from four files: patients, diagnoses, prescriptions and lab results. It is the Coherent
                Data Set from MITRE, and every patient in it is synthetic.
              </p>
              <p>
                Each answer is a number of different patients. A patient counts once, however many records they have.
                There is no way to list patients or open a record.
              </p>

              <h2 id="filters">How filters work</h2>
              <p>A question has up to one of each filter. A patient must match all of them, on any date.</p>
              <ul>
                <li>
                  <strong className="font-semibold">Diagnosis</strong>: the patient has this diagnosis code at least once.
                </li>
                <li>
                  <strong className="font-semibold">Drug</strong>: the patient was prescribed this ingredient at least
                  once, alone or in a combination drug.
                </li>
                <li>
                  <strong className="font-semibold">Lab test</strong>: at least one of the patient&apos;s results meets the
                  comparison. It does not have to be the latest one.
                </li>
              </ul>

              <h2 id="research-question">The research question</h2>
              <p>
                The question on the home page has rules the explorer does not. The patient must be 18 or over on their
                first metformin date, and the HbA1c above 5.7% must come on a later day. That is why its count can be
                lower than the same three filters in the explorer.
              </p>

              <h2 id="cleaning">How the data is cleaned</h2>
              <ul>
                <li>Exact repeats of a row are removed, and so are rows missing something a count needs.</li>
                <li>Rows with an unknown patient or an impossible date are removed.</li>
                <li>Drug names are reduced to their ingredients.</li>
                <li>Each lab test uses one unit. HbA1c in mmol/mol is converted to %. Unknown units are removed.</li>
                <li>Text results, such as smoking status, are withheld because they could identify someone.</li>
              </ul>
              <p>
                The <Link href="/quality">data quality</Link> page shows how many rows each rule affected.
              </p>

              <h2 id="privacy">How patients are protected</h2>
              <ul>
                <li>
                  <strong className="font-semibold">Small counts are withheld.</strong> If fewer than 10 patients match,
                  no number is given. Zero and nine get the same answer. This is a normal answer, not an error.
                </li>
                <li>
                  <strong className="font-semibold">Identities are replaced.</strong> Patient IDs become made-up ones.
                  Names, addresses, birth dates and other ID numbers are not published.
                </li>
                <li>
                  <strong className="font-semibold">Dates are shifted.</strong> All of a patient&apos;s dates move by the
                  same 1 to 365 days, so ages and the order of events stay right.
                </li>
                <li>
                  <strong className="font-semibold">Text is searched before publishing.</strong> If an original ID, address
                  or full name is found, nothing is published.
                </li>
              </ul>

              <h2 id="limitations">Limitations</h2>
              <ul>
                <li>
                  Counts of 10 or more are exact. Someone could compare several overlapping questions to learn about a
                  small group, and the platform does not yet prevent that.
                </li>
                <li>
                  Drug names use text rules and a short list of brands. A rare brand that is not on the list is missing
                  from the count for its real ingredient.
                </li>
                <li>
                  Kidney filtration results in mL/min are left out. They are not adjusted for body surface area, so they
                  cannot be mixed with results in mL/min/1.73 m².
                </li>
                <li>
                  If any other lab test arrives in two units with no safe conversion, only the most common unit is kept.
                </li>
              </ul>
            </article>
          </div>
        </div>
      </section>
    </main>
  )
}
