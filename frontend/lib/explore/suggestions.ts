import type { Catalog, Choice } from '@/lib/api/types'
import { emptyQuery, exploreHref, type ExploreQuery, type LabFilter } from './query'
import { describeLab, labelFor } from './describe'

// Codes from the research question. They are only suggested when the published catalog has them.
export const TYPE_2_DIABETES = '44054006'
export const METFORMIN = 'metformin'
export const HBA1C = '4548-4'

/** The filters inside the research question. Its age and date rules have no filter in the explorer. */
export const RESEARCH_FILTERS: ExploreQuery = {
  diagnosis: TYPE_2_DIABETES,
  drug: METFORMIN,
  lab: { code: HBA1C, operator: '>', value: 5.7 },
}

export interface FollowUp {
  id: string
  /** What to do, e.g. "Add a lab test". */
  label: string
  /** What changes, e.g. "Without metformin". */
  detail: string
  href: string
}

function preferred(choices: Choice[], code: string): string | null {
  return (choices.find((choice) => choice.code === code) ?? choices[0])?.code ?? null
}

export const suggestedDiagnosis = (catalog: Catalog) => preferred(catalog.diagnoses, TYPE_2_DIABETES)
export const suggestedDrug = (catalog: Catalog) => preferred(catalog.drugs, METFORMIN)

/** The API gives no normal range, so other tests start at "above 0". */
export function startingLab(code: string): LabFilter {
  return { code, operator: '>', value: code === HBA1C ? 5.7 : 0 }
}

export function suggestedLab(catalog: Catalog): LabFilter | null {
  const code = preferred(catalog.labs, HBA1C)
  return code ? startingLab(code) : null
}

/** Up to two next questions. After a refusal, only ones that can match more patients. */
export function getFollowUps(query: ExploreQuery, refused: boolean, catalog: Catalog): FollowUp[] {
  const items: FollowUp[] = []
  const add = (id: string, label: string, detail: string, next: ExploreQuery) =>
    items.push({ id, label, detail, href: exploreHref(next) })

  const diagnosis = suggestedDiagnosis(catalog)
  const drug = suggestedDrug(catalog)
  const lab = suggestedLab(catalog)

  if (!refused) {
    if (!query.lab && lab) add('add-lab', 'Add a lab test', describeLab(lab, catalog), { ...query, lab })
    if (!query.drug && drug) add('add-drug', 'Add a drug', labelFor(catalog.drugs, drug), { ...query, drug })
    if (!query.diagnosis && diagnosis) {
      add('add-diagnosis', 'Add a diagnosis', labelFor(catalog.diagnoses, diagnosis), { ...query, diagnosis })
    }
  }
  if (query.drug && (query.lab || query.diagnosis)) {
    add('remove-drug', 'Remove the drug', `Without ${labelFor(catalog.drugs, query.drug)}`, { ...query, drug: null })
  }
  if (query.lab && (query.drug || query.diagnosis)) {
    add('remove-lab', 'Remove the lab test', `Without ${labelFor(catalog.labs, query.lab.code)}`, { ...query, lab: null })
  }
  if (query.diagnosis && (query.drug || query.lab)) {
    add('remove-diagnosis', 'Remove the diagnosis', `Without ${labelFor(catalog.diagnoses, query.diagnosis)}`, {
      ...query,
      diagnosis: null,
    })
  }
  if (refused && items.length < 2) add('start-over', 'Start over', 'No filters', emptyQuery())
  return items.slice(0, 2)
}

export function getExamples(catalog: Catalog): { label: string; query: ExploreQuery }[] {
  const has = (choices: Choice[], code: string) => choices.some((choice) => choice.code === code)
  const hba1c = (value: number): LabFilter => ({ code: HBA1C, operator: '>', value })
  const examples = [
    { label: 'Type 2 diabetes, on metformin', query: { diagnosis: TYPE_2_DIABETES, drug: METFORMIN, lab: null } },
    {
      label: 'The same, with an HbA1c above 5.7%',
      query: { diagnosis: TYPE_2_DIABETES, drug: METFORMIN, lab: hba1c(5.7) },
    },
    { label: 'HbA1c above 20%, a very small group', query: { diagnosis: null, drug: null, lab: hba1c(20) } },
  ]
  return examples.filter(
    ({ query }) =>
      (!query.diagnosis || has(catalog.diagnoses, query.diagnosis)) &&
      (!query.drug || has(catalog.drugs, query.drug)) &&
      (!query.lab || has(catalog.labs, query.lab.code)),
  )
}
