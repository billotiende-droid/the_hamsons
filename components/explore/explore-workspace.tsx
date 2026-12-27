'use client'

import { useCallback, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { Catalogue, CountResult } from '@/lib/api/types'
import { refusalCopy } from '@/lib/explore/describe'
import type { FollowUp } from '@/lib/explore/follow-ups'
import { exploreHref, exploreKey, type ExploreQuery } from '@/lib/explore/query'
import { formatCount } from '@/lib/format'
import { QuestionBuilder } from './question-builder'
import { ResultPanel } from './result-panel'

interface ExploreWorkspaceProps {
  catalogue: Catalogue
  query: ExploreQuery
  result: CountResult
  followUps: FollowUp[]
}

export function ExploreWorkspace({ catalogue, query, result, followUps }: ExploreWorkspaceProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const apply = useCallback(
    (next: ExploreQuery) => {
      const href = exploreHref(next)
      startTransition(() => {
        router.replace(href, { scroll: false })
      })
    },
    [router],
  )

  const announcement =
    result.outcome === 'released'
      ? `Count released: ${formatCount(result.count)} people match this question.`
      : `Count withheld. ${refusalCopy(result).body}`

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start lg:gap-6">
        <QuestionBuilder catalogue={catalogue} query={query} pending={isPending} onApply={apply} />
        <div className="result-slot" data-pending={isPending ? 'true' : 'false'}>
          <ResultPanel
            key={exploreKey(query)}
            query={query}
            result={result}
            catalogue={catalogue}
            followUps={followUps}
          />
        </div>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  )
}
