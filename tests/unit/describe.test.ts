import { describe, expect, it } from 'vitest'
import { describeLab, describeQuery, refusalCopy } from '@/lib/explore/describe'
import { emptyQuery, parseExploreQuery } from '@/lib/explore/query'
import { getReferenceCatalogue } from '@/lib/server/catalogue'

const catalogue = getReferenceCatalogue()
const parse = (search: string) => parseExploreQuery(new URLSearchParams(search), catalogue)

describe('describeQuery', () => {
  it('describes an empty question as everyone in the record', () => {
    expect(describeQuery(emptyQuery(), catalogue)).toBe('Everyone in the record.')
  })

  it('describes a question in one sentence', () => {
    expect(describeQuery(parse('c=type-2-diabetes&d=metformin&age=40-60'), catalogue)).toBe(
      'People aged 40 to 60 with type 2 diabetes, prescribed metformin.',
    )
  })

  it('joins several conditions and drugs with and', () => {
    expect(
      describeQuery(parse('c=asthma&c=copd&d=salbutamol&d=atorvastatin&lab=crp:gte:5'), catalogue),
    ).toBe(
      'People with asthma and chronic obstructive pulmonary disease, prescribed salbutamol and atorvastatin, with CRP at least 5.0 mg/L.',
    )
  })

  it('includes recorded sex when it is filtered', () => {
    expect(describeQuery(parse('c=asthma&sex=female&age=20-40'), catalogue)).toBe(
      'People aged 20 to 40, recorded as female, with asthma.',
    )
  })
})

describe('describeLab', () => {
  it('renders the comparison, value and unit', () => {
    expect(describeLab({ test: 'hba1c', operator: 'gte', value: 58 }, catalogue)).toBe(
      'HbA1c at least 58 mmol/mol',
    )
    expect(describeLab({ test: 'egfr', operator: 'lte', value: 45 }, catalogue)).toBe(
      'eGFR at most 45 mL/min/1.73 m²',
    )
    expect(describeLab({ test: 'tsh', operator: 'lte', value: 0.5 }, catalogue)).toBe(
      'TSH at most 0.50 mIU/L',
    )
  })
})

describe('refusalCopy', () => {
  it('explains the threshold without implying an error', () => {
    const copy = refusalCopy({
      outcome: 'refused',
      rule: 'below_threshold',
      threshold: 10,
      queryId: 'abcdef012345',
      methodVersion: '2.3',
      computedAt: '2026-12-27T10:00:00.000Z',
    })
    expect(copy.lead).toBe('Count withheld')
    expect(copy.body).toContain('Fewer than 10 people match this question')
    expect(copy.body).toContain('could identify someone')
    expect(copy.hint).toContain('Broaden the question')
  })
})
