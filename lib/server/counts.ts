import { createHash } from 'node:crypto'
import type { CountRequest, CountResult } from '@/lib/api/types'
import { COUNT_ROUNDING, DISCLOSURE_THRESHOLD, METHOD_VERSION } from './catalogue'
import { evaluateCohort } from './cohort'
import { parseCountRequest } from './validation'

function canonicalise(request: CountRequest) {
  return {
    conditions: [...request.conditions].sort(),
    drugs: [...request.drugs].sort(),
    lab: request.lab
      ? { test: request.lab.test, operator: request.lab.operator, value: request.lab.value }
      : null,
    age: request.age ? { min: request.age.min, max: request.age.max } : null,
    sex: request.sex ?? 'any',
  }
}

/** Stable identifier for a question, so the same query always quotes the same id. */
export function queryIdFor(request: CountRequest): string {
  return createHash('sha256')
    .update(`${METHOD_VERSION}:${JSON.stringify(canonicalise(request))}`)
    .digest('hex')
    .slice(0, 12)
}

export function countCohort(input: unknown): CountResult {
  const request = parseCountRequest(input)
  const evaluation = evaluateCohort(request)
  const base = {
    threshold: DISCLOSURE_THRESHOLD,
    queryId: queryIdFor(request),
    methodVersion: METHOD_VERSION,
    computedAt: new Date().toISOString(),
  }

  if (!evaluation.released) {
    return { outcome: 'refused', rule: 'below_threshold', ...base }
  }

  return { outcome: 'released', count: evaluation.rounded, rounding: COUNT_ROUNDING, ...base }
}
