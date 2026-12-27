import type { Catalogue } from '@/lib/api/types'

export const METHOD_VERSION = '2.3'
export const DISCLOSURE_THRESHOLD = 10
export const COUNT_ROUNDING = 5
export const AGE_BOUNDS = { min: 0, max: 110 } as const
export const MAX_FILTERS_PER_TYPE = 4

const REFERENCE_CATALOGUE: Catalogue = {
  conditions: [
    { code: 'type-2-diabetes', name: 'Type 2 diabetes' },
    { code: 'hypertension', name: 'Hypertension' },
    { code: 'asthma', name: 'Asthma' },
    { code: 'chronic-kidney-disease', name: 'Chronic kidney disease' },
    { code: 'atrial-fibrillation', name: 'Atrial fibrillation' },
    { code: 'depression', name: 'Depression' },
    { code: 'hypothyroidism', name: 'Hypothyroidism' },
    { code: 'coeliac-disease', name: 'Coeliac disease' },
    { code: 'rheumatoid-arthritis', name: 'Rheumatoid arthritis' },
    { code: 'copd', name: 'Chronic obstructive pulmonary disease' },
  ],
  drugs: [
    { code: 'metformin', name: 'Metformin' },
    { code: 'atorvastatin', name: 'Atorvastatin' },
    { code: 'ramipril', name: 'Ramipril' },
    { code: 'amlodipine', name: 'Amlodipine' },
    { code: 'levothyroxine', name: 'Levothyroxine' },
    { code: 'sertraline', name: 'Sertraline' },
    { code: 'salbutamol', name: 'Salbutamol' },
    { code: 'warfarin', name: 'Warfarin' },
    { code: 'apixaban', name: 'Apixaban' },
    { code: 'omeprazole', name: 'Omeprazole' },
  ],
  labTests: [
    {
      code: 'hba1c',
      name: 'HbA1c',
      unit: 'mmol/mol',
      min: 20,
      max: 150,
      step: 1,
      decimals: 0,
      operators: ['gte', 'lte'],
    },
    {
      code: 'egfr',
      name: 'eGFR',
      unit: 'mL/min/1.73 m²',
      min: 5,
      max: 150,
      step: 1,
      decimals: 0,
      operators: ['gte', 'lte'],
    },
    {
      code: 'total-cholesterol',
      name: 'Total cholesterol',
      unit: 'mmol/L',
      min: 1,
      max: 12,
      step: 0.1,
      decimals: 1,
      operators: ['gte', 'lte'],
    },
    {
      code: 'tsh',
      name: 'TSH',
      unit: 'mIU/L',
      min: 0.01,
      max: 20,
      step: 0.01,
      decimals: 2,
      operators: ['gte', 'lte'],
    },
    {
      code: 'alt',
      name: 'ALT',
      unit: 'U/L',
      min: 1,
      max: 300,
      step: 1,
      decimals: 0,
      operators: ['gte', 'lte'],
    },
    {
      code: 'crp',
      name: 'CRP',
      unit: 'mg/L',
      min: 0.1,
      max: 300,
      step: 0.1,
      decimals: 1,
      operators: ['gte', 'lte'],
    },
    {
      code: 'vitamin-d',
      name: 'Vitamin D',
      unit: 'nmol/L',
      min: 5,
      max: 200,
      step: 1,
      decimals: 0,
      operators: ['gte', 'lte'],
    },
  ],
  sexOptions: [
    { code: 'any', name: 'Any sex' },
    { code: 'female', name: 'Female' },
    { code: 'male', name: 'Male' },
  ],
  ageBounds: { ...AGE_BOUNDS },
  threshold: DISCLOSURE_THRESHOLD,
  rounding: COUNT_ROUNDING,
  methodVersion: METHOD_VERSION,
}

export function getReferenceCatalogue(): Catalogue {
  return structuredClone(REFERENCE_CATALOGUE)
}
