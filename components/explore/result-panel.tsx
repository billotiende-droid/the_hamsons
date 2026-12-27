import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { Catalogue, CountResult } from '@/lib/api/types'
import { describeQuery, refusalCopy } from '@/lib/explore/describe'
import type { FollowUp } from '@/lib/explore/follow-ups'
import type { ExploreQuery } from '@/lib/explore/query'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/utils'

interface ResultPanelProps {
  query: ExploreQuery
  result: CountResult
  catalogue: Catalogue
  followUps: FollowUp[]
  className?: string
}

export function ResultPanel({ query, result, catalogue, followUps, className }: ResultPanelProps) {
  const released = result.outcome === 'released'
  const refusal = result.outcome === 'refused' ? refusalCopy(result) : null
  const heading = released
    ? `Result: ${formatCount(result.count)} people match this question.`
    : 'Result: count withheld.'

  return (
    <section
      className={cn('glass result-panel', className)}
      data-outcome={result.outcome}
      aria-labelledby="result-heading"
    >
      <h2 id="result-heading" className="sr-only">
        {heading}
      </h2>

      <header className="flex items-center justify-between gap-4">
        <p className="eyebrow">Result</p>
        <span className="status-pill" data-outcome={result.outcome}>
          {released ? 'Released' : 'Withheld'}
        </span>
      </header>

      <div className="specimen" data-state={result.outcome}>
        {result.outcome === 'released' ? (
          <>
            <p className="specimen-number" data-testid="result-count">
              {formatCount(result.count)}
            </p>
            <p className="specimen-caption">people match this question</p>
          </>
        ) : (
          <>
            <div className="specimen-frost" aria-hidden="true">
              <span className="frost-bar" />
              <span className="frost-bar" />
              <span className="frost-bar" />
              <span className="frost-bar" />
              <span className="frost-bar" />
            </div>
            <p className="specimen-caption">Below the disclosure threshold of {result.threshold}</p>
          </>
        )}
      </div>

      {result.outcome === 'released' ? (
        <p className="meta reveal-line mt-3">
          Rounded to the nearest {result.rounding}. Counts below {result.threshold} are withheld.
        </p>
      ) : (
        refusal && (
          <div className="reveal-line mt-4" data-testid="refusal">
            <h3 className="text-2xl font-semibold tracking-[-0.01em] text-ink">{refusal.lead}</h3>
            <p className="mt-2 text-base leading-relaxed text-ink">{refusal.body}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{refusal.hint}</p>
          </div>
        )
      )}

      <div className="reveal-line mt-6 border-t border-ink/10 pt-5">
        <p className="eyebrow">Question</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{describeQuery(query, catalogue)}</p>
      </div>

      <div className="reveal-late mt-6">
        <p className="eyebrow">Next question</p>
        <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
          {followUps.map((item) => (
            <li key={item.id} className="min-w-0">
              <Link href={item.href} className="follow-up h-full" data-testid={`follow-up-${item.id}`}>
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium leading-snug text-ink">{item.label}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-ink-muted">{item.detail}</span>
                </span>
                <ArrowRight className="follow-up-arrow size-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <p className="meta mt-6 flex flex-wrap gap-x-4 gap-y-1">
        <span>Method v{result.methodVersion}</span>
        <span>Query {result.queryId}</span>
      </p>
    </section>
  )
}
