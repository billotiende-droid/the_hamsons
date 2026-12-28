import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { AnswerReceipt } from '@/components/receipt'
import type { CountResult } from '@/lib/api/types'
import type { FollowUp } from '@/lib/explore/suggestions'
import { formatCount } from '@/lib/format'
import type { Receipt } from '@/lib/receipt'

interface ResultPanelProps {
  question: string
  /** Null before a question has been asked. */
  result: CountResult | null
  followUps: FollowUp[]
  receipt?: Receipt | null
}

const FROST_BARS = [0, 1, 2, 3, 4]

export function ResultPanel({ question, result, followUps, receipt }: ResultPanelProps) {
  const outcome = result === null ? 'waiting' : result.status === 'ok' ? 'released' : 'refused'

  return (
    <section className="glass result-panel" data-outcome={outcome} aria-labelledby="result-heading">
      <h2 id="result-heading" className="sr-only">
        {resultSentence(result)}
      </h2>

      <header className="flex items-center justify-between gap-4">
        <p className="eyebrow">Result</p>
        {result && (
          <span className="status-pill" data-outcome={outcome}>
            {result.status === 'ok' ? 'Released' : 'Withheld'}
          </span>
        )}
      </header>

      <div className="specimen" data-state={outcome}>
        {result === null ? (
          <p className="text-base leading-relaxed text-ink">
            Choose a diagnosis, a drug or a lab test and the count appears here.
          </p>
        ) : result.status === 'ok' ? (
          <>
            <p className="specimen-number" data-testid="result-count">
              {formatCount(result.patients)}
            </p>
            <p className="specimen-caption">patients match this question</p>
          </>
        ) : (
          <>
            <div className="specimen-frost" aria-hidden="true">
              {FROST_BARS.map((bar) => (
                <span key={bar} className="frost-bar" />
              ))}
            </div>
            <p className="specimen-caption">Count withheld</p>
          </>
        )}
      </div>

      {result?.status === 'refused' && (
        <div className="reveal-line mt-4" data-testid="refusal">
          <h3 className="text-2xl font-semibold tracking-[-0.01em] text-ink">{result.reason}</h3>
          <p className="mt-2 text-base leading-relaxed text-ink">
            A count that small could identify someone, so it is not shown. It could also be zero.
          </p>
        </div>
      )}

      <div className="reveal-line mt-6 border-t border-ink/10 pt-5">
        <p className="eyebrow">Question</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{question}</p>
      </div>

      {followUps.length > 0 && (
        <div className="reveal-late mt-6">
          <p className="eyebrow">Next question</p>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {followUps.map((item) => (
              <li key={item.id} className="min-w-0">
                <Link href={item.href} className="follow-up h-full" data-testid={`follow-up-${item.id}`}>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium leading-snug text-ink">{item.label}</span>
                    <span className="mt-0.5 block break-words text-sm leading-snug text-ink-muted">{item.detail}</span>
                  </span>
                  <ArrowRight className="follow-up-arrow size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {receipt && <AnswerReceipt receipt={receipt} />}
    </section>
  )
}

/** Also read out by screen readers when the answer changes. */
export function resultSentence(result: CountResult | null): string {
  if (result === null) return 'No question asked yet.'
  if (result.status === 'ok') return `Result: ${formatCount(result.patients)} patients match this question.`
  return `Result: count withheld. ${result.reason}`
}
