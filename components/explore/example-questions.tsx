import Link from 'next/link'
import { emptyQuery, exploreHref, exploreKey, type ExploreQuery } from '@/lib/explore/query'

const EXAMPLES: { label: string; query: ExploreQuery }[] = [
  {
    label: 'Type 2 diabetes on metformin, aged 40–60',
    query: {
      ...emptyQuery(),
      conditions: ['type-2-diabetes'],
      drugs: ['metformin'],
      age: { min: 40, max: 60 },
    },
  },
  {
    label: 'Chronic kidney disease with eGFR at most 45',
    query: {
      ...emptyQuery(),
      conditions: ['chronic-kidney-disease'],
      lab: { test: 'egfr', operator: 'lte', value: 45 },
    },
  },
  {
    label: 'Coeliac disease with rheumatoid arthritis, aged 40–45',
    query: {
      ...emptyQuery(),
      conditions: ['coeliac-disease', 'rheumatoid-arthritis'],
      age: { min: 40, max: 45 },
    },
  },
]

export function ExampleQuestions({ currentKey }: { currentKey: string }) {
  return (
    <section aria-labelledby="examples-heading" className="mt-8">
      <h2 id="examples-heading" className="eyebrow">
        Example questions
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => {
          const active = exploreKey(example.query) === currentKey
          return (
            <li key={example.label}>
              <Link
                href={exploreHref(example.query)}
                className="example-link"
                aria-current={active ? 'true' : undefined}
              >
                {example.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
