import { describe, expect, it } from 'vitest'
import { countCohort, queryIdFor } from '@/lib/server/counts'
import { InvalidRequestError } from '@/lib/server/validation'

describe('countCohort', () => {
  it('returns a released outcome with every contract field', () => {
    const result = countCohort({ conditions: ['type-2-diabetes'], drugs: [], sex: 'any' })
    expect(result.outcome).toBe('released')
    if (result.outcome !== 'released') return

    expect(result.count % result.rounding).toBe(0)
    expect(result.rounding).toBe(5)
    expect(result.threshold).toBe(8)
    expect(result.methodVersion).toBe('2.3')
    expect(result.queryId).toMatch(/^[a-f0-9]{12}$/)
    expect(Number.isNaN(Date.parse(result.computedAt))).toBe(false)
  })

  it('refuses a cohort below the threshold and omits the count entirely', () => {
    const result = countCohort({
      conditions: ['coeliac-disease', 'rheumatoid-arthritis'],
      drugs: [],
      age: { min: 40, max: 45 },
      sex: 'any',
    })
    expect(result.outcome).toBe('refused')
    expect(result).not.toHaveProperty('count')
    expect(result).not.toHaveProperty('rounding')
    if (result.outcome !== 'refused') return
    expect(result.rule).toBe('below_threshold')
    expect(result.threshold).toBe(8)
  })

  it('gives the same query id regardless of filter order', () => {
    const first = queryIdFor({
      conditions: ['type-2-diabetes', 'hypertension'],
      drugs: ['metformin', 'ramipril'],
      sex: 'any',
    })
    const second = queryIdFor({
      conditions: ['hypertension', 'type-2-diabetes'],
      drugs: ['ramipril', 'metformin'],
      sex: 'any',
    })
    expect(first).toBe(second)
  })

  it('changes the query id when the question changes', () => {
    const base = queryIdFor({ conditions: ['type-2-diabetes'], drugs: [], sex: 'any' })
    const withDrug = queryIdFor({ conditions: ['type-2-diabetes'], drugs: ['metformin'], sex: 'any' })
    const withSex = queryIdFor({ conditions: ['type-2-diabetes'], drugs: [], sex: 'female' })
    expect(new Set([base, withDrug, withSex]).size).toBe(3)
  })

  it('rejects codes that are not in the catalogue', () => {
    expect(() => countCohort({ conditions: ['scurvy'], drugs: [], sex: 'any' })).toThrow(InvalidRequestError)
  })

  it('rejects repeated codes', () => {
    expect(() => countCohort({ conditions: ['asthma', 'asthma'], drugs: [], sex: 'any' })).toThrow(
      InvalidRequestError,
    )
  })

  it('rejects an age range whose minimum exceeds its maximum', () => {
    try {
      countCohort({ conditions: [], drugs: [], age: { min: 70, max: 40 }, sex: 'any' })
      throw new Error('expected a validation error')
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidRequestError)
      const issues = (error as InvalidRequestError).issues
      expect(issues.some((issue) => issue.path === 'age.min')).toBe(true)
    }
  })

  it('rejects a laboratory value outside the test range', () => {
    try {
      countCohort({ conditions: [], drugs: [], lab: { test: 'hba1c', operator: 'gte', value: 400 }, sex: 'any' })
      throw new Error('expected a validation error')
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidRequestError)
      const issues = (error as InvalidRequestError).issues
      expect(issues.some((issue) => issue.path === 'lab.value')).toBe(true)
    }
  })

  it('rejects properties that are not in the contract', () => {
    expect(() => countCohort({ conditions: [], drugs: [], sex: 'any', limit: 10 })).toThrow(InvalidRequestError)
  })
})
