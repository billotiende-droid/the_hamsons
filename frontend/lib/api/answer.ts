import { ApiRequestError, type ApiClient } from './client'
import type { Catalog, Meta, QualityReport } from './types'

export interface Answer<T> {
  answer: T
  meta: Meta
  catalog: Catalog
  report: QualityReport
}

const ATTEMPTS = 3

/**
 * Ask a question, with everything its receipt needs from the same dataset. A new dataset can be published between
 * two requests, so the dataset ID is read first and checked last. If it changed, everything is asked again.
 */
export async function loadAnswer<T>(api: ApiClient, ask: (catalog: Catalog) => Promise<T>): Promise<Answer<T>> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const meta = await api.getMeta()
    const [catalog, report] = await Promise.all([api.getCatalog(), api.getQualityReport()])
    const answer = await ask(catalog)
    if ((await api.getMeta()).dataset_id === meta.dataset_id) return { answer, meta, catalog, report }
  }
  throw new ApiRequestError(503, 'internal_error', 'The dataset kept changing.')
}
