import type { AgeRange, Catalogue, CountResult, LabCriterion } from '@/lib/api/types'
import { describeLab } from './describe'
import {
  MAX_FILTERS_PER_TYPE,
  addCondition,
  addDrug,
  emptyQuery,
  exploreHref,
  removeCondition,
  removeDrug,
  setAge,
  setLab,
  setSex,
  type ExploreQuery,
} from './query'

export interface FollowUp {
  id: string
  /** Short imperative action, e.g. "Add a lab test". */
  label: string
  /** What the question becomes, e.g. "HbA1c at least 58 mmol/mol". */
  detail: string
  href: string
  query: ExploreQuery
}

const DEFAULT_LAB: LabCriterion = { test: 'hba1c', operator: 'gte', value: 48 }

function codeName(catalogue: Catalogue, collection: 'conditions' | 'drugs', code: string): string {
  return catalogue[collection].find((option) => option.code === code)?.name ?? code
}

function labName(catalogue: Catalogue, code: string): string {
  return catalogue.labTests.find((option) => option.code === code)?.name ?? code
}

export function suggestedLab(query: ExploreQuery): LabCriterion {
  const has = (code: string) => query.conditions.includes(code)
  if (has('type-2-diabetes')) return { test: 'hba1c', operator: 'gte', value: 58 }
  if (has('chronic-kidney-disease')) return { test: 'egfr', operator: 'lte', value: 45 }
  if (has('hypothyroidism')) return { test: 'tsh', operator: 'gte', value: 4 }
  if (has('atrial-fibrillation')) return { test: 'egfr', operator: 'lte', value: 60 }
  if (has('hypertension')) return { test: 'total-cholesterol', operator: 'gte', value: 5 }
  if (has('copd')) return { test: 'crp', operator: 'gte', value: 5 }
  return DEFAULT_LAB
}

export function suggestedCondition(query: ExploreQuery): string {
  if (query.drugs.includes('metformin')) return 'type-2-diabetes'
  if (query.drugs.includes('levothyroxine')) return 'hypothyroidism'
  if (query.drugs.includes('apixaban') || query.drugs.includes('warfarin')) return 'atrial-fibrillation'
  if (query.drugs.includes('sertraline')) return 'depression'
  if (query.drugs.includes('salbutamol')) return 'asthma'
  if (query.drugs.includes('ramipril') || query.drugs.includes('amlodipine')) return 'hypertension'
  return 'hypertension'
}

export function suggestedDrug(query: ExploreQuery): string | null {
  const has = (code: string) => query.conditions.includes(code)
  const preferences = [
    ...(has('type-2-diabetes') ? ['metformin'] : []),
    ...(has('hypertension') ? ['ramipril'] : []),
    ...(has('chronic-kidney-disease') ? ['ramipril'] : []),
    ...(has('hypothyroidism') ? ['levothyroxine'] : []),
    ...(has('atrial-fibrillation') ? ['apixaban'] : []),
    ...(has('depression') ? ['sertraline'] : []),
    ...(has('asthma') || has('copd') ? ['salbutamol'] : []),
    'atorvastatin',
  ]
  return preferences.find((code) => !query.drugs.includes(code)) ?? null
}

function widenAge(age: AgeRange, bounds: AgeRange): AgeRange | null {
  const min = Math.max(bounds.min, age.min - 20)
  const max = Math.min(bounds.max, age.max + 20)
  if (min <= bounds.min && max >= bounds.max) return null
  return { min, max }
}

function candidate(query: ExploreQuery, id: string, label: string, detail: string): FollowUp {
  return { id, label, detail, href: exploreHref(query), query }
}

function releasedCandidates(query: ExploreQuery, catalogue: Catalogue): FollowUp[] {
  const candidates: FollowUp[] = []

  if (!query.lab) {
    const lab = suggestedLab(query)
    candidates.push(candidate(setLab(query, lab), 'add-lab', 'Add a lab test', describeLab(lab, catalogue)))
  }

  if (query.conditions.length === 0) {
    const condition = suggestedCondition(query)
    candidates.push(
      candidate(
        addCondition(query, condition),
        'add-condition',
        'Add a condition',
        codeName(catalogue, 'conditions', condition),
      ),
    )
  }

  if (query.lab) {
    candidates.push(
      candidate(
        setLab(query, null),
        'remove-lab',
        'Remove the lab test',
        `Without the ${labName(catalogue, query.lab.test)} criterion`,
      ),
    )
  }

  if (query.drugs.length > 0) {
    const last = query.drugs[query.drugs.length - 1]
    if (last) {
      candidates.push(
        candidate(
          removeDrug(query, last),
          'remove-drug',
          'Remove the drug filter',
          `Without ${codeName(catalogue, 'drugs', last).toLowerCase()}`,
        ),
      )
    }
  }

  // Adding a drug only makes sense once a condition gives the suggestion a reason.
  const drug = query.conditions.length > 0 && query.drugs.length < MAX_FILTERS_PER_TYPE ? suggestedDrug(query) : null
  if (drug) {
    candidates.push(
      candidate(addDrug(query, drug), 'add-drug', 'Add a drug filter', codeName(catalogue, 'drugs', drug)),
    )
  }

  if (query.age) {
    const widened = widenAge(query.age, catalogue.ageBounds)
    candidates.push(
      widened
        ? candidate(
            setAge(query, widened),
            'widen-age',
            'Widen the age range',
            `Ages ${widened.min} to ${widened.max}`,
          )
        : candidate(setAge(query, null), 'remove-age', 'Remove the age limit', 'Any age'),
    )
  }

  if (query.sex !== 'any') {
    candidates.push(candidate(setSex(query, 'any'), 'include-all-sexes', 'Include all sexes', 'Female and male'))
  }

  return candidates
}

function refusedCandidates(query: ExploreQuery, catalogue: Catalogue): FollowUp[] {
  const candidates: FollowUp[] = []

  if (query.age) {
    const widened = widenAge(query.age, catalogue.ageBounds)
    candidates.push(
      widened
        ? candidate(setAge(query, widened), 'widen-age', 'Widen the age range', `Ages ${widened.min} to ${widened.max}`)
        : candidate(setAge(query, null), 'remove-age', 'Remove the age limit', 'Any age'),
    )
  }

  if (query.drugs.length > 0) {
    const last = query.drugs[query.drugs.length - 1]
    if (last) {
      candidates.push(
        candidate(
          removeDrug(query, last),
          'remove-drug',
          'Remove the drug filter',
          `Without ${codeName(catalogue, 'drugs', last).toLowerCase()}`,
        ),
      )
    }
  }

  if (query.lab) {
    candidates.push(
      candidate(setLab(query, null), 'remove-lab', 'Remove the lab test', `Without the ${labName(catalogue, query.lab.test)} criterion`),
    )
  }

  if (query.conditions.length > 0) {
    const last = query.conditions[query.conditions.length - 1]
    if (last) {
      candidates.push(
        candidate(
          removeCondition(query, last),
          'remove-condition',
          'Remove a condition',
          `Without ${codeName(catalogue, 'conditions', last).toLowerCase()}`,
        ),
      )
    }
  }

  if (query.sex !== 'any') {
    candidates.push(candidate(setSex(query, 'any'), 'include-all-sexes', 'Include all sexes', 'Female and male'))
  }

  return candidates
}

/**
 * Two useful next questions. Released results offer refinements first and then
 * relaxations; refused results only offer changes that make the cohort larger.
 */
export function getFollowUps(query: ExploreQuery, result: CountResult, catalogue: Catalogue): FollowUp[] {
  const candidates = result.outcome === 'released' ? releasedCandidates(query, catalogue) : refusedCandidates(query, catalogue)

  const selected: FollowUp[] = []
  const seen = new Set<string>([exploreHref(query)])
  for (const item of candidates) {
    if (seen.has(item.href)) continue
    seen.add(item.href)
    selected.push(item)
    if (selected.length === 2) break
  }

  // Every outcome must leave the reader with two routes forward, even if the
  // question is already as broad or as narrow as it can be.
  const fallbacks: FollowUp[] = [
    candidate(emptyQuery(), 'reset', 'See the whole record', 'No filters'),
    query.lab
      ? candidate(setLab(query, DEFAULT_LAB), 'swap-lab', 'Replace the lab test', describeLab(DEFAULT_LAB, catalogue))
      : candidate(setLab(query, DEFAULT_LAB), 'add-lab-fallback', 'Add a lab test', describeLab(DEFAULT_LAB, catalogue)),
    candidate(addCondition(query, 'hypertension'), 'add-condition-fallback', 'Add a condition', 'Hypertension'),
  ]
  for (const item of fallbacks) {
    if (selected.length === 2) break
    if (seen.has(item.href)) continue
    seen.add(item.href)
    selected.push(item)
  }

  return selected
}
