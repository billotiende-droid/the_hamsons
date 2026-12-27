import { createApiClient, type ApiClient } from './client'
import type { Catalogue, CountRequest, CountResult, QualityReport } from './types'
import { getReferenceCatalogue } from '@/lib/server/catalogue'
import { countCohort } from '@/lib/server/counts'
import { getReferenceQualityReport } from '@/lib/server/quality'

// When API_BASE_URL is configured, server components call the clinical backend
// through the same contract the browser-facing route handlers implement.
// Without it, they read the in-repo reference service directly, which avoids a
// self-request over HTTP during server rendering.
function configuredBackend(): ApiClient | null {
  const baseUrl = process.env.API_BASE_URL
  return baseUrl ? createApiClient(baseUrl) : null
}

export async function loadCatalogue(): Promise<Catalogue> {
  const backend = configuredBackend()
  return backend ? backend.getCatalogue() : getReferenceCatalogue()
}

export async function loadCount(request: CountRequest): Promise<CountResult> {
  const backend = configuredBackend()
  return backend ? backend.requestCount(request) : countCohort(request)
}

export async function loadQuality(): Promise<QualityReport> {
  const backend = configuredBackend()
  return backend ? backend.getQuality() : getReferenceQualityReport()
}
