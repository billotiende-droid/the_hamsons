import type { ApiError, Catalogue, CountRequest, CountResult, QualityReport } from './types'

export class ApiRequestError extends Error {
  readonly status: number
  readonly code: string
  readonly issues: ApiError['error']['issues']

  constructor(status: number, code: string, message: string, issues?: ApiError['error']['issues']) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.code = code
    this.issues = issues
  }
}

export interface ApiClient {
  getCatalogue(): Promise<Catalogue>
  requestCount(request: CountRequest): Promise<CountResult>
  getQuality(): Promise<QualityReport>
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

function isErrorBody(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'error' in value
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

/**
 * Typed client for the clinical data API. Used by the server-side data access
 * layer when `API_BASE_URL` points at the real backend, and by the contract
 * tests against the local route handlers.
 */
export function createApiClient(baseUrl: string, fetchImpl: FetchLike = fetch): ApiClient {
  const root = baseUrl.replace(/\/+$/, '')

  async function fail(response: Response): Promise<never> {
    const body = await readJson(response)
    if (isErrorBody(body)) {
      throw new ApiRequestError(
        response.status,
        body.error.code,
        body.error.message,
        body.error.issues,
      )
    }
    throw new ApiRequestError(response.status, 'service_unavailable', `Request failed with status ${response.status}.`)
  }

  async function get<T>(path: string): Promise<T> {
    const response = await fetchImpl(`${root}${path}`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    })
    if (!response.ok) return fail(response)
    return (await response.json()) as T
  }

  return {
    getCatalogue: () => get<Catalogue>('/catalogue'),
    getQuality: () => get<QualityReport>('/quality'),
    async requestCount(request: CountRequest): Promise<CountResult> {
      const response = await fetchImpl(`${root}/counts`, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(request),
        cache: 'no-store',
      })
      if (!response.ok) return fail(response)
      return (await response.json()) as CountResult
    },
  }
}
