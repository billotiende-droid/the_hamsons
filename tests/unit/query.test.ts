import { describe, expect, it } from 'vitest'
import {
  addCondition,
  emptyQuery,
  exploreHref,
  exploreKey,
  parseExploreQuery,
  removeDrug,
  replaceCondition,
  serializeExploreQuery,
  toCountRequest,
} from '@/lib/explore/query'
import { getReferenceCatalogue } from '@/lib/server/catalogue'

const catalogue = getReferenceCatalogue()
const parse = (search: string) => parseExploreQuery(new URLSearchParams(search), catalogue)

describe('parseExploreQuery', () => {
  it('parses a complete question', () => {
    const query = parse(
      'c=type-2-diabetes&c=chronic-kidney-disease&d=metformin&lab=egfr:lte:45&age=40-60&sex=female',
    )
    expect(query).toEqual({
      conditions: ['type-2-diabetes', 'chronic-kidney-disease'],
      drugs: ['metformin'],
      lab: { test: 'egfr', operator: 'lte', value: 45 },
      age: { min: 40, max: 60 },
      sex: 'female',
    })
  })

  it('returns an empty question for empty parameters', () => {
    expect(parse('')).toEqual(emptyQuery())
  })

  it('drops unknown codes, duplicates and anything beyond the filter cap', () => {
    const query = parse(
      'c=type-2-diabetes&c=not-real&c=type-2-diabetes&c=asthma&c=copd&c=depression&c=hypertension',
    )
    expect(query.conditions).toEqual(['type-2-diabetes', 'asthma', 'copd', 'depression'])
  })

  it('snaps age bounds outward to the five-year grid', () => {
    expect(parse('age=18-24').age).toEqual({ min: 15, max: 25 })
    expect(parse('age=37-101').age).toEqual({ min: 35, max: 105 })
  })

  it('treats the full age range as no age filter', () => {
    expect(parse('age=0-110').age).toBeNull()
  })

  it('drops an age range that is inverted or unreadable', () => {
    expect(parse('age=80-20').age).toBeNull()
    expect(parse('age=forty-sixty').age).toBeNull()
  })

  it('clamps laboratory values to the test range and rounds to its precision', () => {
    expect(parse('lab=tsh:gte:999').lab).toEqual({ test: 'tsh', operator: 'gte', value: 20 })
    expect(parse('lab=hba1c:gte:48.6').lab).toEqual({ test: 'hba1c', operator: 'gte', value: 49 })
    expect(parse('lab=egfr:lte:2').lab).toEqual({ test: 'egfr', operator: 'lte', value: 5 })
  })

  it('drops laboratory criteria with an unknown test, operator or value', () => {
    expect(parse('lab=ferritin:gte:5').lab).toBeNull()
    expect(parse('lab=hba1c:between:5').lab).toBeNull()
    expect(parse('lab=hba1c:gte:many').lab).toBeNull()
  })

  it('falls back to any sex for unrecognised values', () => {
    expect(parse('sex=male').sex).toBe('male')
    expect(parse('sex=unknown').sex).toBe('any')
  })
})

describe('serialisation', () => {
  it('round-trips through the URL in canonical order', () => {
    const search =
      'c=type-2-diabetes&c=chronic-kidney-disease&d=metformin&lab=egfr:lte:45&age=40-60&sex=female'
    const query = parse(search)
    expect(serializeExploreQuery(query).toString()).toBe(search)
    expect(exploreHref(query)).toBe(`/explore?${search}`)
    expect(exploreKey(query)).toBe(search)
  })

  it('points at the bare path for an empty question', () => {
    expect(exploreHref(emptyQuery())).toBe('/explore')
    expect(exploreKey(emptyQuery())).toBe('')
  })
})

describe('toCountRequest', () => {
  it('omits absent filters', () => {
    expect(toCountRequest(emptyQuery())).toEqual({ conditions: [], drugs: [], sex: 'any' })
    expect('lab' in toCountRequest(emptyQuery())).toBe(false)
    expect('age' in toCountRequest(emptyQuery())).toBe(false)
  })

  it('includes the filters that are present', () => {
    const request = toCountRequest(
      parse('c=asthma&d=salbutamol&lab=crp:gte:5&age=20-40&sex=male'),
    )
    expect(request).toEqual({
      conditions: ['asthma'],
      drugs: ['salbutamol'],
      lab: { test: 'crp', operator: 'gte', value: 5 },
      age: { min: 20, max: 40 },
      sex: 'male',
    })
  })
})

describe('query mutations', () => {
  it('adds conditions up to the cap without duplicating', () => {
    let query = emptyQuery()
    for (const code of ['type-2-diabetes', 'asthma', 'copd', 'depression', 'hypertension']) {
      query = addCondition(query, code)
    }
    expect(query.conditions).toEqual(['type-2-diabetes', 'asthma', 'copd', 'depression'])
    expect(addCondition(query, 'asthma')).toBe(query)
  })

  it('replaces a condition in place and ignores collisions', () => {
    const query = addCondition(addCondition(emptyQuery(), 'asthma'), 'copd')
    expect(replaceCondition(query, 'asthma', 'depression').conditions).toEqual(['depression', 'copd'])
    expect(replaceCondition(query, 'asthma', 'copd')).toBe(query)
  })

  it('removes a drug without touching the rest of the question', () => {
    const query = parse('c=type-2-diabetes&d=metformin&d=atorvastatin&age=40-60')
    expect(removeDrug(query, 'metformin').drugs).toEqual(['atorvastatin'])
    expect(removeDrug(query, 'metformin').conditions).toEqual(['type-2-diabetes'])
  })
})
