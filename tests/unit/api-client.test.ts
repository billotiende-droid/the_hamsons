import { describe, expect, it, vi } from 'vitest'
import { ApiRequestError, createApiClient } from '@/lib/api/client'
import type { CountRequest, RefusedCount } from '@/lib/api/types'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>

function mockFetch(respond: () => Response) {
  return vi.fn<FetchImpl>(async () => respond())
}

const REQUEST: CountRequest = {
  conditions: ['coeliac-disease', 'rheumatoid-arthritis'],
  drugs: [],
  age: { min: 40, max: 50 },
  sex: 'any',
}

describe('createApiClient', () => {
  it('posts the question to /counts and returns the outcome', async () => {
    const refused: RefusedCount = {
      outcome: 'refused',
      rule: 'below_threshold',
      threshold: 10,
      queryId: 'abcdef012345',
      methodVersion: '2.3',
      computedAt: '2026-12-27T10:00:00.000Z',
    }
    const fetchImpl = mockFetch(() => jsonResponse(refused))
    const client = createApiClient('https://api.example.test/v1/', fetchImpl)

    const result = await client.requestCount(REQUEST)

    expect(result).toEqual(refused)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe('https://api.example.test/v1/counts')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual(REQUEST)
  })

  it('reads the catalogue from /catalogue', async () => {
    const fetchImpl = mockFetch(() =>
      jsonResponse({
        conditions: [],
        drugs: [],
        labTests: [],
        sexOptions: [],
        ageBounds: { min: 0, max: 110 },
        threshold: 10,
        rounding: 5,
        methodVersion: '2.3',
      }),
    )
    const client = createApiClient('https://api.example.test/v1', fetchImpl)

    const catalogue = await client.getCatalogue()

    expect(catalogue.threshold).toBe(10)
    expect(fetchImpl.mock.calls[0]?.[0]).toBe('https://api.example.test/v1/catalogue')
  })

  it('turns a contract error into an ApiRequestError with its issues', async () => {
    const fetchImpl = mockFetch(() =>
      jsonResponse(
        {
          error: {
            code: 'invalid_request',
            message: 'The request does not match the contract.',
            issues: [{ path: 'age.min', message: 'Age range minimum must not exceed its maximum.' }],
          },
        },
        400,
      ),
    )
    const client = createApiClient('https://api.example.test/v1', fetchImpl)

    await expect(client.requestCount(REQUEST)).rejects.toMatchObject({
      name: 'ApiRequestError',
      status: 400,
      code: 'invalid_request',
      issues: [{ path: 'age.min' }],
    })
  })

  it('reports a non-JSON failure as service unavailable', async () => {
    const fetchImpl = mockFetch(() => new Response('upstream timed out', { status: 504 }))
    const client = createApiClient('https://api.example.test/v1', fetchImpl)

    const error = await client.getQuality().catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiRequestError)
    expect(error).toMatchObject({ status: 504, code: 'service_unavailable' })
  })
})
