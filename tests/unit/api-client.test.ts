import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from '@/lib/api/client'
import type { CohortRequest } from '@/lib/api/types'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const REQUEST: CohortRequest = { diagnosis: '44054006', drug: null, lab: null, operator: null, value: null }

function setUp(respond: () => Response | Promise<Response>) {
  const fetchImpl = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => respond())
  return { fetchImpl, api: createApiClient('https://api.example.test/', fetchImpl) }
}

describe('createApiClient', () => {
  it('posts a question and returns the answer', async () => {
    const { api, fetchImpl } = setUp(() => json({ status: 'ok', patients: 152 }))

    expect(await api.countCohort(REQUEST)).toEqual({ status: 'ok', patients: 152 })

    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe('https://api.example.test/api/v1/cohorts/count')
    expect(init).toMatchObject({ method: 'POST', cache: 'no-store' })
    expect(init?.headers).toMatchObject({ 'content-type': 'application/json' })
    expect(JSON.parse(String(init?.body))).toEqual(REQUEST)
  })

  it('returns a refusal as an answer, not an error', async () => {
    const refusal = { status: 'refused', reason: 'Fewer than 10 patients match.' }
    expect(await setUp(() => json(refusal)).api.countCohort(REQUEST)).toEqual(refusal)
  })

  it('keeps the code from a contract error', async () => {
    const { api } = setUp(() => json({ code: 'no_dataset', message: 'None yet.' }, 503))
    await expect(api.getMeta()).rejects.toMatchObject({ status: 503, code: 'no_dataset', message: 'None yet.' })
  })

  it.each([
    ['a refused connection', () => Promise.reject(new TypeError('fetch failed'))],
    ['a page that is not JSON', () => new Response('<html>', { status: 200 })],
    ['a gateway error', () => new Response('timed out', { status: 504 })],
  ])('reports %s as unreachable', async (_name, respond) => {
    await expect(setUp(respond).api.getCatalog()).rejects.toMatchObject({ code: 'unreachable' })
  })

  it('treats bad-input tests that were not run as missing, but not an outage', async () => {
    const missing = setUp(() => json({ code: 'not_found', message: '' }, 404))
    expect(await missing.api.getBadInputTests()).toBeNull()
    const down = setUp(() => json({ code: 'internal_error', message: '' }, 500))
    await expect(down.api.getBadInputTests()).rejects.toMatchObject({ code: 'internal_error' })
  })
})
