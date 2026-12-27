import type {
  BadInputTest,
  Catalog,
  CohortRequest,
  CountResult,
  ErrorCode,
  Meta,
  QualityReport,
  ResearchAnswer,
} from './types'

/** `unreachable` is ours: the backend gave no answer, or one that isn't in the contract. */
export type ProblemCode = ErrorCode | 'unreachable'

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: ProblemCode,
    message: string,
  ) {
    super(message)
    this.name = 'ApiRequestError'
  }
}

export interface ApiClient {
  getMeta(): Promise<Meta>
  getCatalog(): Promise<Catalog>
  getResearchQuestion(): Promise<ResearchAnswer>
  countCohort(request: CohortRequest): Promise<CountResult>
  getQualityReport(): Promise<QualityReport>
  /** Null when the bad-input tests have not been run. */
  getBadInputTests(): Promise<BadInputTest[] | null>
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

const TIMEOUT_MS = 10_000

function isErrorBody(value: unknown): value is { code: ErrorCode; message: string } {
  return typeof value === 'object' && value !== null && 'code' in value && 'message' in value
}

export function createApiClient(baseUrl: string, fetchImpl: FetchLike = fetch): ApiClient {
  const root = `${baseUrl.replace(/\/+$/, '')}/api/v1`

  async function send<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response
    try {
      response = await fetchImpl(`${root}${path}`, {
        ...init,
        headers: { accept: 'application/json', ...init.headers },
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch {
      throw new ApiRequestError(0, 'unreachable', 'The backend did not answer.')
    }
    const body: unknown = await response.json().catch(() => null)
    if (response.ok && body !== null) return body as T
    if (isErrorBody(body)) throw new ApiRequestError(response.status, body.code, body.message)
    throw new ApiRequestError(response.status, 'unreachable', `Unexpected answer with status ${response.status}.`)
  }

  return {
    getMeta: () => send('/meta'),
    getCatalog: () => send('/catalog'),
    getResearchQuestion: () => send('/research-question'),
    countCohort: (request) =>
      send('/cohorts/count', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
      }),
    getQualityReport: () => send('/quality/report'),
    getBadInputTests: () =>
      send<BadInputTest[]>('/quality/bad-input-tests').catch((error: unknown) => {
        if (error instanceof ApiRequestError && error.code === 'not_found') return null
        throw error
      }),
  }
}
