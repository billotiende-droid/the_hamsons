import { describe, expect, it } from 'vitest'
import { POST as postCount } from '@/app/api/v1/counts/route'
import { GET as getCatalogue } from '@/app/api/v1/catalogue/route'
import { GET as getQuality } from '@/app/api/v1/quality/route'

function countRequest(body: unknown, raw?: string) {
  return postCount(
    new Request('http://localhost/api/v1/counts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw ?? JSON.stringify(body),
    }),
  )
}

describe('route handlers implement the contract', () => {
  it('GET /api/v1/catalogue returns the filter vocabulary', async () => {
    const response = await getCatalogue()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.threshold).toBe(10)
    expect(body.rounding).toBe(5)
    expect(body.conditions.map((condition: { code: string }) => condition.code)).toContain('type-2-diabetes')
  })

  it('GET /api/v1/quality returns every source with measures and gaps', async () => {
    const response = await getQuality()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.sources.length).toBe(5)
    for (const source of body.sources) {
      expect(source.measures.length).toBeGreaterThan(0)
      expect(source.gaps.length).toBeGreaterThan(0)
    }
  })

  it('POST /api/v1/counts releases a rounded count', async () => {
    const response = await countRequest({
      conditions: ['type-2-diabetes'],
      drugs: ['metformin'],
      age: { min: 40, max: 60 },
      sex: 'any',
    })
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.outcome).toBe('released')
    expect(body.count % 5).toBe(0)
    expect(body.threshold).toBe(10)
  })

  it('POST /api/v1/counts refuses a small cohort with HTTP 200 and no count', async () => {
    const response = await countRequest({
      conditions: ['coeliac-disease', 'rheumatoid-arthritis'],
      drugs: [],
      age: { min: 40, max: 45 },
      sex: 'any',
    })
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.outcome).toBe('refused')
    expect(body.rule).toBe('below_threshold')
    expect(body).not.toHaveProperty('count')
  })

  it('POST /api/v1/counts rejects a body that does not match the contract', async () => {
    const response = await countRequest({ conditions: ['scurvy'], drugs: [], sex: 'any' })
    expect(response.status).toBe(400)
    const body = await response.json()
    expect(body.error.code).toBe('invalid_request')
    expect(body.error.issues[0].path).toBe('conditions')
  })

  it('POST /api/v1/counts rejects malformed JSON', async () => {
    const response = await countRequest(undefined, '{not json')
    expect(response.status).toBe(400)
    const body = await response.json()
    expect(body.error.code).toBe('invalid_request')
  })
})
