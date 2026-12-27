import { describe, expect, it } from 'vitest'
import type { CountRequest } from '@/lib/api/types'
import { evaluateCohort, REGISTERED_POPULATION } from '@/lib/server/cohort'

function request(overrides: Partial<CountRequest> = {}): CountRequest {
  return { conditions: [], drugs: [], sex: 'any', ...overrides }
}

const EVERYONE = evaluateCohort(request())
const DIABETES_ON_METFORMIN = request({
  conditions: ['type-2-diabetes'],
  drugs: ['metformin'],
  age: { min: 40, max: 60 },
})

describe('evaluateCohort', () => {
  it('returns the registered population for an empty question', () => {
    expect(EVERYONE.raw).toBeCloseTo(REGISTERED_POPULATION, 6)
    expect(EVERYONE.released).toBe(true)
    expect(EVERYONE.rounded).toBe(REGISTERED_POPULATION)
  })

  it('rounds released counts to the nearest five', () => {
    expect(EVERYONE.rounded % 5).toBe(0)
    expect(evaluateCohort(DIABETES_ON_METFORMIN).rounded % 5).toBe(0)
  })

  it('produces a plausible count for type 2 diabetes on metformin, aged 40 to 60', () => {
    const evaluation = evaluateCohort(DIABETES_ON_METFORMIN)
    expect(evaluation.released).toBe(true)
    expect(evaluation.raw).toBeGreaterThan(20_000)
    expect(evaluation.raw).toBeLessThan(45_000)
  })

  it('splits the population cleanly between recorded female and male', () => {
    const female = evaluateCohort(request({ sex: 'female' })).raw
    const male = evaluateCohort(request({ sex: 'male' })).raw
    expect(female + male).toBeCloseTo(REGISTERED_POPULATION, 4)
    expect(female).toBeGreaterThan(male)
  })

  it('withholds a cohort smaller than the disclosure threshold but still models it', () => {
    const evaluation = evaluateCohort(
      request({
        conditions: ['coeliac-disease', 'rheumatoid-arthritis'],
        age: { min: 40, max: 45 },
      }),
    )
    expect(evaluation.raw).toBeGreaterThan(0)
    expect(evaluation.raw).toBeLessThan(10)
    expect(evaluation.released).toBe(false)
  })

  it('never increases a count when another filter is added', () => {
    const withoutLab = evaluateCohort(DIABETES_ON_METFORMIN).raw
    const withLab = evaluateCohort({
      ...DIABETES_ON_METFORMIN,
      lab: { test: 'hba1c', operator: 'gte', value: 58 },
    }).raw
    expect(withLab).toBeLessThan(withoutLab)
  })

  it('releases a plausible count for chronic kidney disease with eGFR at most 45', () => {
    const evaluation = evaluateCohort(
      request({
        conditions: ['chronic-kidney-disease'],
        lab: { test: 'egfr', operator: 'lte', value: 45 },
      }),
    )
    expect(evaluation.released).toBe(true)
    expect(evaluation.raw).toBeGreaterThan(15_000)
    expect(evaluation.raw).toBeLessThan(60_000)
  })

  it('makes a laboratory criterion likelier in the condition it belongs to', () => {
    const withDiabetes = evaluateCohort(
      request({
        conditions: ['type-2-diabetes'],
        lab: { test: 'hba1c', operator: 'gte', value: 58 },
      }),
    ).raw
    const withoutDiabetes = evaluateCohort(
      request({ lab: { test: 'hba1c', operator: 'gte', value: 58 } }),
    ).raw
    expect(withDiabetes).toBeGreaterThan(0)
    expect(withDiabetes / withoutDiabetes).toBeGreaterThan(2)
  })

  it('bounds extreme laboratory thresholds so one test never collapses to zero on its own', () => {
    const evaluation = evaluateCohort(
      request({ lab: { test: 'tsh', operator: 'gte', value: 19 } }),
    )
    expect(evaluation.raw).toBeGreaterThan(0)
    expect(evaluation.raw).toBeLessThan(5_000)
  })

  it('ignores unknown codes rather than throwing', () => {
    expect(evaluateCohort(request({ conditions: ['not-a-condition'] })).raw).toBeCloseTo(
      REGISTERED_POPULATION,
      6,
    )
  })
})
