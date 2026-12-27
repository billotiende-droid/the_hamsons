import type { components } from './schema'

// Human-readable aliases over the generated contract types. Import from here so
// a contract rename is a one-line change rather than a codebase-wide search.
export type Sex = components['schemas']['Sex']
export type AgeRange = components['schemas']['AgeRange']
export type LabOperator = components['schemas']['LabOperator']
export type LabCriterion = components['schemas']['LabCriterion']
export type CountRequest = components['schemas']['CountRequest']
export type CountResult = components['schemas']['CountResult']
export type ReleasedCount = components['schemas']['ReleasedCount']
export type RefusedCount = components['schemas']['RefusedCount']
export type Catalogue = components['schemas']['Catalogue']
export type ConditionOption = components['schemas']['ConditionOption']
export type DrugOption = components['schemas']['DrugOption']
export type LabTestOption = components['schemas']['LabTestOption']
export type SexOption = components['schemas']['SexOption']
export type QualityReport = components['schemas']['QualityReport']
export type QualitySource = components['schemas']['QualitySource']
export type QualityMeasure = components['schemas']['QualityMeasure']
export type ApiError = components['schemas']['Error']
