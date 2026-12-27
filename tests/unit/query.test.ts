import { describe, expect, it } from 'vitest'
import { describeQuery } from '@/lib/explore/describe'
import { emptyQuery, exploreHref, exploreKey, parseExploreQuery, toCohortRequest } from '@/lib/explore/query'
import { formatRule } from '@/lib/format'
import { catalog } from '../catalog'

const parse = (search: string) => parseExploreQuery(new URLSearchParams(search), catalog)
const FULL = 'c=44054006&d=metformin&lab=4548-4:gt:5.7'

describe('question in the URL', () => {
  it('reads a full question and writes the same URL', () => {
    const query = parse(FULL)
    expect(query).toEqual({
      diagnosis: '44054006',
      drug: 'metformin',
      lab: { code: '4548-4', operator: '>', value: 5.7 },
    })
    expect(exploreHref(query)).toBe(`/explore?${FULL}`)
  })

  it('reads the shape Next.js gives pages', () => {
    expect(parseExploreQuery({ c: ['nope', '44054006'], d: undefined }, catalog).diagnosis).toBe('44054006')
  })

  it.each([
    ['gt', '>'],
    ['gte', '>='],
    ['lt', '<'],
    ['lte', '<='],
  ])('reads %s as %s', (name, operator) => {
    expect(parse(`lab=4548-4:${name}:-1.5`).lab).toEqual({ code: '4548-4', operator, value: -1.5 })
  })

  it('keeps names that hold a slash', () => {
    const query = parse('d=acetaminophen/hydrocodone')
    expect(parse(exploreKey(query))).toEqual(query)
  })

  it.each([
    'c=type-2-diabetes',
    'age=40-60&sex=female',
    'lab=nope:gt:5',
    'lab=4548-4:between:5',
    'lab=4548-4:gt:',
    'lab=4548-4:gt:many',
    'lab=4548-4:gt:1e999',
    'lab=4548-4:gt:5:6',
    'lab=',
  ])('drops what the API does not know: %s', (search) => {
    expect(parse(search)).toEqual(emptyQuery())
  })
})

describe('toCohortRequest', () => {
  it('sends only the fields in the contract', () => {
    expect(toCohortRequest(parse(FULL))).toEqual({
      diagnosis: '44054006',
      drug: 'metformin',
      lab: '4548-4',
      operator: '>',
      value: 5.7,
    })
  })

  it('keeps zero, and asks nothing without a filter', () => {
    expect(toCohortRequest(parse('lab=8302-2:gt:0'))?.value).toBe(0)
    expect(toCohortRequest(emptyQuery())).toBeNull()
  })
})

describe('wording', () => {
  it('describes a question in one sentence', () => {
    expect(describeQuery(parse(FULL), catalog)).toBe(
      'Patients diagnosed with Diabetes, prescribed metformin, with any result for Hemoglobin A1c (%) above 5.7.',
    )
  })

  it('makes any rule name readable', () => {
    expect(formatRule('some_new_rule')).toBe('Some new rule')
  })
})
