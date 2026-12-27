import type { Catalog, Choice } from '@/lib/api/types'
import { OPERATOR_WORDS, type ExploreQuery, type LabFilter } from './query'

export function labelFor(choices: Choice[], code: string): string {
  return choices.find((choice) => choice.code === code)?.label ?? code
}

/** The label already ends with the unit, so the value needs none. */
export function describeLab(lab: LabFilter, catalog: Catalog): string {
  return `${labelFor(catalog.labs, lab.code)} ${OPERATOR_WORDS[lab.operator]} ${lab.value}`
}

export function describeQuery(query: ExploreQuery, catalog: Catalog): string {
  const clauses: string[] = []
  if (query.diagnosis) clauses.push(`diagnosed with ${labelFor(catalog.diagnoses, query.diagnosis)}`)
  if (query.drug) clauses.push(`prescribed ${labelFor(catalog.drugs, query.drug)}`)
  if (query.lab) clauses.push(`with any result for ${describeLab(query.lab, catalog)}`)
  return clauses.length > 0 ? `Patients ${clauses.join(', ')}.` : 'No question yet.'
}
