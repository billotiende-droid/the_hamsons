import Link from 'next/link'
import type { Catalog } from '@/lib/api/types'
import { exploreHref, exploreKey } from '@/lib/explore/query'
import { getExamples } from '@/lib/explore/suggestions'

export function ExampleQuestions({ catalog, currentKey }: { catalog: Catalog; currentKey: string }) {
  const examples = getExamples(catalog)
  if (examples.length === 0) return null
  return (
    <section aria-labelledby="examples-heading" className="mt-8">
      <h2 id="examples-heading" className="eyebrow">
        Example questions
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {examples.map((example) => (
          <li key={example.label}>
            <Link
              href={exploreHref(example.query)}
              className="example-link"
              aria-current={exploreKey(example.query) === currentKey ? 'true' : undefined}
            >
              {example.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
