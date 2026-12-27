import type {
  AgeRange,
  Catalogue,
  CountRequest,
  LabCriterion,
  LabTestOption,
  Sex,
} from '@/lib/api/types'

/**
 * The explore question. It mirrors the contract's `CountRequest` but uses
 * `null` for absent filters so the builder can render rows declaratively.
 */
export interface ExploreQuery {
  conditions: string[]
  drugs: string[]
  lab: LabCriterion | null
  age: AgeRange | null
  sex: Sex
}

export const AGE_GRID = 5
export const MAX_FILTERS_PER_TYPE = 4

export function emptyQuery(): ExploreQuery {
  return { conditions: [], drugs: [], lab: null, age: null, sex: 'any' }
}

type QueryInput = URLSearchParams | Record<string, string | string[] | undefined>

function readAll(input: QueryInput, key: string): string[] {
  if (input instanceof URLSearchParams) return input.getAll(key)
  const value = input[key]
  if (value === undefined) return []
  return Array.isArray(value) ? value : [value]
}

function readOne(input: QueryInput, key: string): string | null {
  return readAll(input, key)[0] ?? null
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function uniqueKnown(values: string[], known: ReadonlySet<string>): string[] {
  const result: string[] = []
  for (const value of values) {
    if (known.has(value) && !result.includes(value)) result.push(value)
    if (result.length === MAX_FILTERS_PER_TYPE) break
  }
  return result
}

// Ages snap to a five-year grid so the URL, the selects and the count always
// describe the same range. Bounds round outward, never inward.
function parseAge(raw: string | null, bounds: AgeRange): AgeRange | null {
  if (!raw) return null
  const match = /^(\d{1,3})-(\d{1,3})$/.exec(raw)
  if (!match) return null
  const rawMin = Number(match[1])
  const rawMax = Number(match[2])
  if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax) || rawMin > rawMax) return null

  const min = clamp(Math.floor(rawMin / AGE_GRID) * AGE_GRID, bounds.min, bounds.max)
  const max = clamp(Math.ceil(rawMax / AGE_GRID) * AGE_GRID, bounds.min, bounds.max)
  if (min > max) return null
  if (min <= bounds.min && max >= bounds.max) return null
  return { min, max }
}

export function parseLab(raw: string | null, labTests: readonly LabTestOption[]): LabCriterion | null {
  if (!raw) return null
  const [testCode, operator, valueText] = raw.split(':')
  const test = labTests.find((option) => option.code === testCode)
  if (!test || (operator !== 'gte' && operator !== 'lte') || valueText === undefined) return null
  if (!test.operators.includes(operator)) return null

  const parsed = Number(valueText)
  if (!Number.isFinite(parsed)) return null
  const value = Number(clamp(parsed, test.min, test.max).toFixed(test.decimals))
  return { test: test.code, operator, value }
}

export function parseExploreQuery(input: QueryInput, catalogue: Catalogue): ExploreQuery {
  const conditionCodes = new Set(catalogue.conditions.map((condition) => condition.code))
  const drugCodes = new Set(catalogue.drugs.map((drug) => drug.code))
  const sexRaw = readOne(input, 'sex')

  return {
    conditions: uniqueKnown(readAll(input, 'c'), conditionCodes),
    drugs: uniqueKnown(readAll(input, 'd'), drugCodes),
    lab: parseLab(readOne(input, 'lab'), catalogue.labTests),
    age: parseAge(readOne(input, 'age'), catalogue.ageBounds),
    sex: sexRaw === 'female' || sexRaw === 'male' ? sexRaw : 'any',
  }
}

function buildSearch(query: ExploreQuery): URLSearchParams {
  const params = new URLSearchParams()
  for (const code of query.conditions) params.append('c', code)
  for (const code of query.drugs) params.append('d', code)
  if (query.lab) params.set('lab', `${query.lab.test}:${query.lab.operator}:${query.lab.value}`)
  if (query.age) params.set('age', `${query.age.min}-${query.age.max}`)
  if (query.sex !== 'any') params.set('sex', query.sex)
  return params
}

// Colons are legal in a query string and keep laboratory criteria readable
// (`lab=egfr:lte:45`), so undo the encoding URLSearchParams applies to them.
export function serializeExploreQuery(query: ExploreQuery): string {
  return buildSearch(query).toString().replaceAll('%3A', ':')
}

export function exploreHref(query: ExploreQuery): string {
  const search = serializeExploreQuery(query)
  return search ? `/explore?${search}` : '/explore'
}

/** Stable string for a question; used as the React key that replays the reveal. */
export function exploreKey(query: ExploreQuery): string {
  return serializeExploreQuery(query)
}

export function toCountRequest(query: ExploreQuery): CountRequest {
  return {
    conditions: [...query.conditions],
    drugs: [...query.drugs],
    ...(query.lab ? { lab: query.lab } : {}),
    ...(query.age ? { age: query.age } : {}),
    sex: query.sex,
  }
}

export function activeFilterCount(query: ExploreQuery): number {
  return (
    query.conditions.length +
    query.drugs.length +
    (query.lab ? 1 : 0) +
    (query.age ? 1 : 0) +
    (query.sex !== 'any' ? 1 : 0)
  )
}

export function addCondition(query: ExploreQuery, code: string): ExploreQuery {
  if (query.conditions.includes(code) || query.conditions.length >= MAX_FILTERS_PER_TYPE) return query
  return { ...query, conditions: [...query.conditions, code] }
}

export function removeCondition(query: ExploreQuery, code: string): ExploreQuery {
  return { ...query, conditions: query.conditions.filter((item) => item !== code) }
}

export function replaceCondition(query: ExploreQuery, previous: string, next: string): ExploreQuery {
  if (previous === next || query.conditions.includes(next)) return query
  return { ...query, conditions: query.conditions.map((item) => (item === previous ? next : item)) }
}

export function addDrug(query: ExploreQuery, code: string): ExploreQuery {
  if (query.drugs.includes(code) || query.drugs.length >= MAX_FILTERS_PER_TYPE) return query
  return { ...query, drugs: [...query.drugs, code] }
}

export function removeDrug(query: ExploreQuery, code: string): ExploreQuery {
  return { ...query, drugs: query.drugs.filter((item) => item !== code) }
}

export function replaceDrug(query: ExploreQuery, previous: string, next: string): ExploreQuery {
  if (previous === next || query.drugs.includes(next)) return query
  return { ...query, drugs: query.drugs.map((item) => (item === previous ? next : item)) }
}

export function setLab(query: ExploreQuery, lab: LabCriterion | null): ExploreQuery {
  return { ...query, lab }
}

export function setAge(query: ExploreQuery, age: AgeRange | null): ExploreQuery {
  return { ...query, age }
}

export function setSex(query: ExploreQuery, sex: Sex): ExploreQuery {
  return { ...query, sex }
}
