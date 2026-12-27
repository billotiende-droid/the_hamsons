import type { Catalog, CohortRequest, LabOperator } from '@/lib/api/types'

/** The question being asked: at most one of each filter, as the API allows. It lives in the URL. */
export interface ExploreQuery {
  diagnosis: string | null
  drug: string | null
  lab: LabFilter | null
}

export interface LabFilter {
  code: string
  operator: LabOperator
  value: number
}

/** `<` and `>` are awkward in a URL, so it uses short names: `lab=4548-4:gt:5.7`. */
const URL_OPERATORS: Record<LabOperator, string> = { '>': 'gt', '>=': 'gte', '<': 'lt', '<=': 'lte' }

export const OPERATOR_WORDS: Record<LabOperator, string> = {
  '>': 'above',
  '>=': 'at least',
  '<': 'below',
  '<=': 'at most',
}

export const OPERATORS = Object.keys(OPERATOR_WORDS) as LabOperator[]

export function emptyQuery(): ExploreQuery {
  return { diagnosis: null, drug: null, lab: null }
}

type QueryInput = URLSearchParams | Record<string, string | string[] | undefined>

function readAll(input: QueryInput, key: string): string[] {
  if (input instanceof URLSearchParams) return input.getAll(key)
  const value = input[key]
  if (value === undefined) return []
  return Array.isArray(value) ? value : [value]
}

export function parseLabValue(text: string): number | null {
  const value = Number(text)
  return text.trim() !== '' && Number.isFinite(value) ? value : null
}

function parseLab(raw: string | undefined, catalog: Catalog): LabFilter | null {
  const [code, name, text, ...extra] = raw?.split(':') ?? []
  const operator = OPERATORS.find((item) => URL_OPERATORS[item] === name)
  const value = parseLabValue(text ?? '')
  if (!code || !operator || value === null || extra.length > 0) return null
  return catalog.labs.some((lab) => lab.code === code) ? { code, operator, value } : null
}

/** Lenient, so old or mistyped links still open: anything not in the catalog is dropped. */
export function parseExploreQuery(input: QueryInput, catalog: Catalog): ExploreQuery {
  const known = (key: string, choices: Catalog['drugs']) =>
    readAll(input, key).find((code) => choices.some((choice) => choice.code === code)) ?? null
  return {
    diagnosis: known('c', catalog.diagnoses),
    drug: known('d', catalog.drugs),
    lab: parseLab(readAll(input, 'lab')[0], catalog),
  }
}

export function labParam(lab: LabFilter): string {
  return `${lab.code}:${URL_OPERATORS[lab.operator]}:${lab.value}`
}

/** Stable text for a question; also the React key that replays the reveal. */
export function exploreKey(query: ExploreQuery): string {
  const params = new URLSearchParams()
  if (query.diagnosis) params.set('c', query.diagnosis)
  if (query.drug) params.set('d', query.drug)
  if (query.lab) params.set('lab', labParam(query.lab))
  // Colons are legal in a query string and keep the lab filter readable.
  return params.toString().replaceAll('%3A', ':')
}

export function exploreHref(query: ExploreQuery): string {
  const search = exploreKey(query)
  return search ? `/explore?${search}` : '/explore'
}

export function filterCount(query: ExploreQuery): number {
  return [query.diagnosis, query.drug, query.lab].filter((filter) => filter !== null).length
}

/** Null when there is nothing to ask: the API needs at least one filter. */
export function toCohortRequest(query: ExploreQuery): CohortRequest | null {
  if (filterCount(query) === 0) return null
  return {
    diagnosis: query.diagnosis,
    drug: query.drug,
    lab: query.lab?.code ?? null,
    operator: query.lab?.operator ?? null,
    value: query.lab?.value ?? null,
  }
}
