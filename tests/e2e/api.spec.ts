import { expect, test } from '@playwright/test'

test.describe('Clinical data API', () => {
  test('catalogue and quality follow the contract', async ({ request }) => {
    const catalogue = await request.get('/api/v1/catalogue')
    expect(catalogue.status()).toBe(200)
    const catalogueBody = await catalogue.json()
    expect(catalogueBody.threshold).toBe(10)
    expect(catalogueBody.rounding).toBe(5)
    expect(catalogueBody.labTests.length).toBeGreaterThan(0)

    const quality = await request.get('/api/v1/quality')
    expect(quality.status()).toBe(200)
    const qualityBody = await quality.json()
    expect(qualityBody.sources.length).toBe(5)
  })

  test('releases a rounded count for a well-populated question', async ({ request }) => {
    const response = await request.post('/api/v1/counts', {
      data: {
        conditions: ['type-2-diabetes'],
        drugs: ['metformin'],
        age: { min: 40, max: 60 },
        sex: 'any',
      },
    })

    expect(response.status()).toBe(200)
    const body = await response.json()
    expect(body.outcome).toBe('released')
    expect(body.count % 5).toBe(0)
    expect(body.rounding).toBe(5)
    expect(body.threshold).toBe(10)
    expect(body.queryId).toMatch(/^[a-f0-9]{12}$/)
  })

  test('returns a refusal as a normal response with no count', async ({ request }) => {
    const response = await request.post('/api/v1/counts', {
      data: {
        conditions: ['coeliac-disease', 'rheumatoid-arthritis'],
        drugs: [],
        age: { min: 40, max: 45 },
        sex: 'any',
      },
    })

    expect(response.status()).toBe(200)
    const body = await response.json()
    expect(body.outcome).toBe('refused')
    expect(body.rule).toBe('below_threshold')
    expect(body).not.toHaveProperty('count')
  })

  test('answers 400 when the request breaks the contract', async ({ request }) => {
    const response = await request.post('/api/v1/counts', {
      data: { conditions: ['not-a-condition'], drugs: [], sex: 'any' },
    })

    expect(response.status()).toBe(400)
    const body = await response.json()
    expect(body.error.code).toBe('invalid_request')
    expect(body.error.issues[0].path).toBe('conditions')
  })
})
