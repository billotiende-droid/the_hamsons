import { describe, expect, it } from 'vitest'
import type { CountResult, RefusedCount, ReleasedCount } from '@/lib/api/types'
import { getFollowUps } from '@/lib/explore/follow-ups'
import { emptyQuery, exploreHref, parseExploreQuery, type ExploreQuery } from '@/lib/explore/query'
import { getReferenceCatalogue } from '@/lib/server/catalogue'

const catalogue = getReferenceCatalogue()
const parse = (search: string) => parseExploreQuery(new URLSearchParams(search), catalogue)

function released(count = 1000): ReleasedCount {
  return {
    outcome: 'released',
    count,
    rounding: 5,
    threshold: 10,
    queryId: 'abcdef012345',
    methodVersion: '2.3',
    computedAt: '2026-12-27T10:00:00.000Z',
  }
}

function refused(): RefusedCount {
  return {
    outcome: 'refused',
    rule: 'below_threshold',
    threshold: 10,
    queryId: 'abcdef012345',
    methodVersion: '2.3',
    computedAt: '2026-12-27T10:00:00.000Z',
  }
}

function expectTwoUsefulFollowUps(query: ExploreQuery, result: CountResult) {
  const followUps = getFollowUps(query, result, catalogue)
  expect(followUps).toHaveLength(2)
  expect(new Set(followUps.map((item) => item.href)).size).toBe(2)
  for (const item of followUps) {
    expect(item.href).not.toBe(exploreHref(query))
    expect(item.href.startsWith('/explore')).toBe(true)
    expect(item.label.length).toBeGreaterThan(0)
    expect(item.detail.length).toBeGreaterThan(0)
  }
  return followUps
}

describe('getFollowUps for released results', () => {
  it('offers a lab test to add and the drug filter to remove for a diabetes question', () => {
    const query = parse('c=type-2-diabetes&d=metformin&age=40-60')
    const followUps = expectTwoUsefulFollowUps(query, released(30_210))
    expect(followUps.map((item) => item.label)).toEqual(['Add a lab test', 'Remove the drug filter'])
    expect(followUps[0]?.detail).toBe('HbA1c at least 58 mmol/mol')
    expect(followUps[1]?.detail).toBe('Without metformin')
    expect(followUps[0]?.query.lab).toEqual({ test: 'hba1c', operator: 'gte', value: 58 })
    expect(followUps[1]?.query.drugs).toEqual([])
  })

  it('starts an empty question with a lab test and a condition', () => {
    const followUps = expectTwoUsefulFollowUps(emptyQuery(), released(2_481_930))
    expect(followUps.map((item) => item.label)).toEqual(['Add a lab test', 'Add a condition'])
    expect(followUps[0]?.query.lab).toEqual({ test: 'hba1c', operator: 'gte', value: 48 })
    expect(followUps[1]?.query.conditions).toEqual(['hypertension'])
  })

  it('suggests a drug that matches the condition already chosen', () => {
    const followUps = expectTwoUsefulFollowUps(parse('c=asthma'), released(140_000))
    expect(followUps.map((item) => item.label)).toEqual(['Add a lab test', 'Add a drug filter'])
    expect(followUps[1]?.detail).toBe('Salbutamol')
  })

  it('suggests a lipid test for hypertension and a TSH test for hypothyroidism', () => {
    expect(expectTwoUsefulFollowUps(parse('c=hypertension'), released(300_000))[0]?.detail).toBe(
      'Total cholesterol at least 5.0 mmol/L',
    )
    expect(expectTwoUsefulFollowUps(parse('c=hypothyroidism'), released(90_000))[0]?.detail).toBe(
      'TSH at least 4.00 mIU/L',
    )
  })

  it('offers two removals once a question has a lab test and a drug', () => {
    const query = parse('c=chronic-kidney-disease&d=ramipril&lab=egfr:lte:45&age=40-60')
    const followUps = expectTwoUsefulFollowUps(query, released(5_000))
    expect(followUps.map((item) => item.label)).toEqual(['Remove the lab test', 'Remove the drug filter'])
  })

  it('never repeats the current question when a fully specified query is released', () => {
    const query = parse('c=type-2-diabetes&d=metformin&lab=hba1c:gte:58&age=40-60&sex=female')
    const followUps = expectTwoUsefulFollowUps(query, released(12_000))
    expect(followUps.map((item) => item.label)).toEqual(['Remove the lab test', 'Remove the drug filter'])
  })
})

describe('getFollowUps for refused results', () => {
  it('offers only changes that make a small cohort larger', () => {
    const query = parse('c=coeliac-disease&c=rheumatoid-arthritis&age=40-45')
    const followUps = expectTwoUsefulFollowUps(query, refused())
    expect(followUps.map((item) => item.label)).toEqual(['Widen the age range', 'Remove a condition'])
    expect(followUps[0]?.detail).toBe('Ages 20 to 65')
    expect(followUps[0]?.query.age).toEqual({ min: 20, max: 65 })
    expect(followUps[1]?.detail).toBe('Without rheumatoid arthritis')
    expect(followUps[1]?.query.conditions).toEqual(['coeliac-disease'])
  })

  it('removes the drug first when one is narrowing the cohort', () => {
    const query = parse('c=coeliac-disease&d=warfarin&age=40-45')
    const followUps = expectTwoUsefulFollowUps(query, refused())
    expect(followUps.map((item) => item.label)).toEqual(['Widen the age range', 'Remove the drug filter'])
  })

  it('always leaves two routes out of a refusal, even for a single-filter question', () => {
    const query = parse('lab=tsh:gte:19')
    const followUps = expectTwoUsefulFollowUps(query, refused())
    expect(followUps.map((item) => item.label)).toEqual(['Remove the lab test', 'Replace the lab test'])
  })
})
