import { describe, expect, it } from 'vitest'
import { parseExploreQuery } from '@/lib/explore/query'
import { getExamples, getFollowUps, suggestedDrug, suggestedLab } from '@/lib/explore/suggestions'
import { catalog } from '../catalog'

const EMPTY = { diagnoses: [], drugs: [], labs: [] }
const followUps = (search: string, refused: boolean) =>
  getFollowUps(parseExploreQuery(new URLSearchParams(search), catalog), refused, catalog)

describe('getFollowUps', () => {
  it('offers to narrow a released count', () => {
    expect(followUps('c=44054006', false).map((item) => item.href)).toEqual([
      '/explore?c=44054006&lab=4548-4:gt:5.7',
      '/explore?c=44054006&d=metformin',
    ])
  })

  it('offers only wider questions after a refusal', () => {
    const items = followUps('c=44054006&d=metformin&lab=4548-4:gt:20', true)
    expect(items.map((item) => item.id)).toEqual(['remove-drug', 'remove-lab'])
    expect(followUps('lab=4548-4:gt:20', true).map((item) => item.id)).toEqual(['start-over'])
  })
})

describe('suggestions follow the published catalog', () => {
  it('prefers the research codes and falls back to the first choice', () => {
    expect(suggestedDrug(catalog)).toBe('metformin')
    expect(suggestedDrug({ ...catalog, drugs: [{ code: 'aspirin', label: 'aspirin' }] })).toBe('aspirin')
    expect(suggestedLab({ ...catalog, labs: catalog.labs.slice(0, 1) })).toMatchObject({ code: '8302-2', value: 0 })
  })

  it('suggests nothing that is not published', () => {
    expect(getExamples(catalog)).toHaveLength(3)
    expect(getExamples({ ...catalog, labs: [] })).toHaveLength(1)
    expect(getExamples(EMPTY)).toEqual([])
    expect(suggestedLab(EMPTY)).toBeNull()
  })
})
