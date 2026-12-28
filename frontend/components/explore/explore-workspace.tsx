'use client'

import { useCallback, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { Catalog, CountResult } from '@/lib/api/types'
import { describeQuery } from '@/lib/explore/describe'
import type { FollowUp } from '@/lib/explore/suggestions'
import { exploreHref, exploreKey, type ExploreQuery } from '@/lib/explore/query'
import type { Receipt } from '@/lib/receipt'
import { QuestionBuilder } from './question-builder'
import { ResultPanel, resultSentence } from './result-panel'

interface ExploreWorkspaceProps {
  catalog: Catalog
  query: ExploreQuery
  result: CountResult | null
  followUps: FollowUp[]
  /** Null before a question has been asked. */
  receipt: Receipt | null
}

export function ExploreWorkspace({ catalog, query, result, followUps, receipt }: ExploreWorkspaceProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const apply = useCallback(
    (next: ExploreQuery) => {
      startTransition(() => {
        router.replace(exploreHref(next), { scroll: false })
      })
    },
    [router],
  )

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start lg:gap-6">
        <QuestionBuilder catalog={catalog} query={query} pending={isPending} onApply={apply} />
        <div className="result-slot" data-pending={isPending ? 'true' : 'false'}>
          <ResultPanel
            key={exploreKey(query)}
            question={describeQuery(query, catalog)}
            result={result}
            followUps={followUps}
            receipt={receipt}
          />
        </div>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {resultSentence(result)}
      </p>
    </>
  )
}
