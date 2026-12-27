import type { Catalogue, LabCriterion, RefusedCount, Sex } from '@/lib/api/types'
import type { ExploreQuery } from './query'

function lowerFirst(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1)
}

function joinWithAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

export function formatAge(age: { min: number; max: number }): string {
  return `${age.min} to ${age.max}`
}

export function formatLabValue(criterion: LabCriterion, catalogue: Catalogue): string {
  const test = catalogue.labTests.find((option) => option.code === criterion.test)
  const value = criterion.value.toFixed(test?.decimals ?? 0)
  return test ? `${value} ${test.unit}` : String(value)
}

export function describeLab(criterion: LabCriterion, catalogue: Catalogue): string {
  const test = catalogue.labTests.find((option) => option.code === criterion.test)
  const name = test?.name ?? criterion.test
  const comparison = criterion.operator === 'gte' ? 'at least' : 'at most'
  return `${name} ${comparison} ${formatLabValue(criterion, catalogue)}`
}

export function describeSex(sex: Sex): string {
  return sex === 'any' ? 'any sex' : `recorded as ${sex}`
}

export function describeQuery(query: ExploreQuery, catalogue: Catalogue): string {
  const head: string[] = []
  if (query.age) head.push(`aged ${formatAge(query.age)}`)
  if (query.sex !== 'any') head.push(describeSex(query.sex))

  const clauses: string[] = []

  const conditionNames = query.conditions
    .map((code) => catalogue.conditions.find((condition) => condition.code === code)?.name)
    .filter((name): name is string => Boolean(name))
    .map(lowerFirst)
  if (conditionNames.length > 0) clauses.push(`with ${joinWithAnd(conditionNames)}`)

  const drugNames = query.drugs
    .map((code) => catalogue.drugs.find((drug) => drug.code === code)?.name)
    .filter((name): name is string => Boolean(name))
    .map(lowerFirst)
  if (drugNames.length > 0) clauses.push(`prescribed ${joinWithAnd(drugNames)}`)

  if (query.lab) clauses.push(`with ${describeLab(query.lab, catalogue)}`)

  if (head.length === 0 && clauses.length === 0) return 'Everyone in the record.'

  const [firstClause, ...moreClauses] = clauses
  if (head.length === 0) return `People ${clauses.join(', ')}.`

  const headText = head.join(', ')
  if (!firstClause) return `People ${headText}.`

  // "People aged 40 to 60 with type 2 diabetes" reads as one phrase, but a
  // recorded-sex qualifier or a leading drug or lab clause needs a comma.
  const attachesDirectly = head.length === 1 && query.age !== null && firstClause.startsWith('with ')
  const rest = moreClauses.length > 0 ? `, ${moreClauses.join(', ')}` : ''
  return `People ${headText}${attachesDirectly ? ' ' : ', '}${firstClause}${rest}.`
}

export function refusalCopy(result: RefusedCount): { lead: string; body: string; hint: string } {
  return {
    lead: 'Count withheld',
    body: `Fewer than ${result.threshold} people match this question. A count that small could identify someone, so the platform does not release it.`,
    hint: 'Broaden the question below and the count will clear.',
  }
}
