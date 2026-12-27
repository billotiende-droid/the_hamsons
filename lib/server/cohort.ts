import type { AgeRange, CountRequest, LabCriterion, Sex } from '@/lib/api/types'
import { AGE_BOUNDS, COUNT_ROUNDING, DISCLOSURE_THRESHOLD } from './catalogue'

/**
 * Deterministic reference implementation of the counting service.
 *
 * Production counts come from the clinical backend behind `API_BASE_URL`. This
 * model exists so the frontend, the route handlers and the tests share one
 * well-defined behaviour: filters combine with AND, probabilities are
 * conditioned on age, and the disclosure rule (withhold below the threshold,
 * round released counts) is applied exactly as the contract describes.
 *
 * It is a population model, not patient data. Nothing here is derived from
 * real individuals.
 */

export const REGISTERED_POPULATION = 2_481_930

type AgeBand = readonly [start: number, end: number, share: number]

// Half-open bands; the last band is closed at AGE_BOUNDS.max. Shares sum to 1.
const AGE_BANDS: readonly AgeBand[] = [
  [0, 10, 0.108],
  [10, 20, 0.111],
  [20, 30, 0.128],
  [30, 40, 0.132],
  [40, 50, 0.126],
  [50, 60, 0.131],
  [60, 70, 0.114],
  [70, 80, 0.086],
  [80, 90, 0.047],
  [90, 111, 0.017],
]

const SEX_SHARE: Record<Sex, number> = { any: 1, female: 0.506, male: 0.494 }

interface ConditionModel {
  prevalence: number
  /** Distribution of people with the condition across AGE_BANDS; sums to 1. */
  ageShares: readonly number[]
}

interface DrugModel {
  prevalence: number
  ageShares: readonly number[]
  /** Share of people with a condition who are prescribed the drug. */
  byCondition: Readonly<Record<string, number>>
}

const CONDITIONS: Readonly<Record<string, ConditionModel>> = {
  'type-2-diabetes': {
    prevalence: 0.071,
    ageShares: [0.006, 0.01, 0.02, 0.038, 0.078, 0.183, 0.252, 0.222, 0.135, 0.056],
  },
  hypertension: {
    prevalence: 0.142,
    ageShares: [0.004, 0.006, 0.014, 0.032, 0.074, 0.156, 0.228, 0.232, 0.172, 0.082],
  },
  asthma: {
    prevalence: 0.058,
    ageShares: [0.072, 0.086, 0.088, 0.098, 0.128, 0.136, 0.126, 0.104, 0.092, 0.07],
  },
  'chronic-kidney-disease': {
    prevalence: 0.041,
    ageShares: [0.002, 0.004, 0.01, 0.022, 0.062, 0.134, 0.216, 0.246, 0.196, 0.108],
  },
  'atrial-fibrillation': {
    prevalence: 0.023,
    ageShares: [0.001, 0.002, 0.004, 0.008, 0.022, 0.062, 0.146, 0.258, 0.276, 0.221],
  },
  depression: {
    prevalence: 0.086,
    ageShares: [0.022, 0.042, 0.094, 0.122, 0.14, 0.15, 0.128, 0.11, 0.096, 0.096],
  },
  hypothyroidism: {
    prevalence: 0.037,
    ageShares: [0.006, 0.012, 0.03, 0.056, 0.102, 0.158, 0.186, 0.186, 0.142, 0.122],
  },
  'coeliac-disease': {
    prevalence: 0.008,
    ageShares: [0.036, 0.064, 0.086, 0.098, 0.12, 0.144, 0.156, 0.134, 0.096, 0.066],
  },
  'rheumatoid-arthritis': {
    prevalence: 0.009,
    ageShares: [0.001, 0.002, 0.006, 0.014, 0.04, 0.1, 0.186, 0.236, 0.22, 0.195],
  },
  copd: {
    prevalence: 0.026,
    ageShares: [0.002, 0.003, 0.006, 0.014, 0.046, 0.138, 0.226, 0.236, 0.18, 0.149],
  },
}

const DRUGS: Readonly<Record<string, DrugModel>> = {
  metformin: {
    prevalence: 0.064,
    ageShares: [0.001, 0.002, 0.006, 0.016, 0.056, 0.168, 0.272, 0.266, 0.157, 0.056],
    byCondition: { 'type-2-diabetes': 0.64 },
  },
  atorvastatin: {
    prevalence: 0.109,
    ageShares: [0.001, 0.002, 0.005, 0.012, 0.046, 0.142, 0.254, 0.27, 0.185, 0.083],
    byCondition: {
      'type-2-diabetes': 0.48,
      'chronic-kidney-disease': 0.34,
      'atrial-fibrillation': 0.38,
    },
  },
  ramipril: {
    prevalence: 0.052,
    ageShares: [0.001, 0.003, 0.008, 0.02, 0.062, 0.156, 0.24, 0.244, 0.176, 0.09],
    byCondition: {
      hypertension: 0.3,
      'chronic-kidney-disease': 0.22,
      'type-2-diabetes': 0.16,
    },
  },
  amlodipine: {
    prevalence: 0.058,
    ageShares: [0.001, 0.002, 0.006, 0.016, 0.058, 0.152, 0.254, 0.268, 0.176, 0.067],
    byCondition: { hypertension: 0.34, 'chronic-kidney-disease': 0.12 },
  },
  levothyroxine: {
    prevalence: 0.042,
    ageShares: [0.004, 0.008, 0.022, 0.046, 0.1, 0.166, 0.198, 0.196, 0.146, 0.114],
    byCondition: { hypothyroidism: 0.86 },
  },
  sertraline: {
    prevalence: 0.031,
    ageShares: [0.008, 0.02, 0.062, 0.102, 0.14, 0.168, 0.148, 0.122, 0.114, 0.116],
    byCondition: { depression: 0.42 },
  },
  salbutamol: {
    prevalence: 0.057,
    ageShares: [0.062, 0.074, 0.078, 0.09, 0.122, 0.136, 0.128, 0.108, 0.104, 0.098],
    byCondition: { asthma: 0.61, copd: 0.68 },
  },
  warfarin: {
    prevalence: 0.017,
    ageShares: [0.001, 0.002, 0.004, 0.007, 0.02, 0.062, 0.15, 0.246, 0.268, 0.24],
    byCondition: { 'atrial-fibrillation': 0.52 },
  },
  apixaban: {
    prevalence: 0.021,
    ageShares: [0.001, 0.001, 0.003, 0.006, 0.018, 0.058, 0.148, 0.264, 0.288, 0.213],
    byCondition: { 'atrial-fibrillation': 0.58 },
  },
  omeprazole: {
    prevalence: 0.068,
    ageShares: [0.008, 0.014, 0.036, 0.072, 0.132, 0.174, 0.18, 0.156, 0.124, 0.104],
    byCondition: {},
  },
}

interface BandOverlap {
  /** Share of the whole population inside the range. */
  population: number
  /** Fraction of each age band that lies inside the range. */
  fractions: readonly number[]
}

function overlapBands(age: AgeRange): BandOverlap {
  const fractions = AGE_BANDS.map(([start, end]) => {
    const overlap = Math.max(0, Math.min(age.max + 1, end) - Math.max(age.min, start))
    return overlap / (end - start)
  })
  const population = AGE_BANDS.reduce((sum, band, index) => sum + band[2] * (fractions[index] ?? 0), 0)
  return { population, fractions }
}

function distributionShare(shares: readonly number[], fractions: readonly number[]): number {
  return shares.reduce((sum, share, index) => sum + share * (fractions[index] ?? 0), 0)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function erf(x: number): number {
  const sign = x < 0 ? -1 : 1
  const ax = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * ax)
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
  return sign * (1 - poly * Math.exp(-ax * ax))
}

function normalCdf(x: number, mean: number, sd: number): number {
  return 0.5 * (1 + erf((x - mean) / (sd * Math.SQRT2)))
}

interface LabContext {
  ageMid: number
  conditions: ReadonlySet<string>
  drugs: ReadonlySet<string>
}

function labProfile(test: string, ctx: LabContext): { mean: number; sd: number } {
  const has = (code: string) => ctx.conditions.has(code)
  const takes = (code: string) => ctx.drugs.has(code)

  switch (test) {
    case 'hba1c': {
      const diabetes = has('type-2-diabetes')
      return {
        mean: 41 + (diabetes ? 21 : 0) + (has('chronic-kidney-disease') ? 2 : 0),
        sd: diabetes ? 14 : 7,
      }
    }
    case 'egfr': {
      const ckd = has('chronic-kidney-disease')
      return {
        mean:
          88 -
          0.45 * (ctx.ageMid - 40) -
          (ckd ? 36 : 0) -
          (has('type-2-diabetes') ? 7 : 0) -
          (has('hypertension') ? 5 : 0) -
          (has('atrial-fibrillation') ? 3 : 0),
        sd: ckd ? 18 : 14,
      }
    }
    case 'total-cholesterol':
      return {
        mean: 5.1 - (takes('atorvastatin') ? 0.6 : 0) + (has('type-2-diabetes') ? 0.2 : 0) - 0.02 * (ctx.ageMid - 40),
        sd: 1,
      }
    case 'tsh': {
      const thyroid = has('hypothyroidism')
      return {
        mean: 2 + (thyroid ? (takes('levothyroxine') ? 0.5 : 3.2) : 0),
        sd: thyroid ? 2.2 : 1,
      }
    }
    case 'alt':
      return { mean: 24 + (has('type-2-diabetes') ? 8 : 0) + (has('chronic-kidney-disease') ? 3 : 0), sd: 13 }
    case 'crp':
      return { mean: 2.8 + (has('rheumatoid-arthritis') ? 2.4 : 0) + (has('copd') ? 1.4 : 0), sd: 3 }
    case 'vitamin-d':
      return { mean: 56 - (has('chronic-kidney-disease') ? 6 : 0) - 0.25 * Math.max(0, ctx.ageMid - 50), sd: 24 }
    default:
      return { mean: 0, sd: 1 }
  }
}

function labProbability(criterion: LabCriterion, ctx: LabContext): number {
  if (!LAB_TESTS.has(criterion.test)) return 0
  const { mean, sd } = labProfile(criterion.test, ctx)
  const atMost = normalCdf(criterion.value, mean, sd)
  const probability = criterion.operator === 'lte' ? atMost : 1 - atMost
  // A laboratory criterion is never true for everyone or no one; the bounds
  // keep extreme thresholds from collapsing to a guaranteed refusal.
  return clamp(probability, 0.0005, 0.999)
}

const LAB_TESTS: ReadonlySet<string> = new Set([
  'hba1c',
  'egfr',
  'total-cholesterol',
  'tsh',
  'alt',
  'crp',
  'vitamin-d',
])

export interface CohortEvaluation {
  /** Unrounded modelled number of matching people. */
  raw: number
  /** Released count, rounded to COUNT_ROUNDING. Only meaningful when released. */
  rounded: number
  released: boolean
}

export function evaluateCohort(request: CountRequest): CohortEvaluation {
  const conditions = request.conditions ?? []
  const drugs = request.drugs ?? []
  const age = request.age ?? { min: AGE_BOUNDS.min, max: AGE_BOUNDS.max }
  const sex = request.sex ?? 'any'

  const overlap = overlapBands(age)
  const conditionSet = new Set(conditions)
  const drugSet = new Set(drugs)

  let probability = overlap.population * SEX_SHARE[sex]

  // Conditions are treated as independent given age; the age-conditioned
  // prevalence is what keeps combinations realistic across age ranges.
  if (overlap.population > 0) {
    for (const code of conditionSet) {
      const model = CONDITIONS[code]
      if (!model) continue
      const share = distributionShare(model.ageShares, overlap.fractions)
      probability *= (model.prevalence * share) / overlap.population
    }

    for (const code of drugSet) {
      const model = DRUGS[code]
      if (!model) continue
      const ageRatio = clamp(distributionShare(model.ageShares, overlap.fractions) / overlap.population, 0, 3)
      const linked = [...conditionSet]
        .map((condition) => model.byCondition[condition])
        .filter((value): value is number => typeof value === 'number')
      const base = linked.length > 0 ? Math.max(...linked) : model.prevalence
      probability *= clamp(base * ageRatio, 0, 0.97)
    }
  }

  if (request.lab) {
    const ageMid = (age.min + Math.min(age.max, AGE_BOUNDS.max)) / 2
    probability *= labProbability(request.lab, { ageMid, conditions: conditionSet, drugs: drugSet })
  }

  probability = clamp(probability, 0, 1)
  const raw = REGISTERED_POPULATION * probability
  return {
    raw,
    rounded: Math.round(raw / COUNT_ROUNDING) * COUNT_ROUNDING,
    released: raw >= DISCLOSURE_THRESHOLD,
  }
}
