import type { components } from './schema'

// Readable names for the generated contract types. Import from here, not from ./schema.
type Schemas = components['schemas']
export type Meta = Schemas['Meta']
export type Choice = Schemas['Choice']
export type Catalog = Schemas['Catalog']
export type CohortRequest = Schemas['CohortRequest']
export type CountResult = Schemas['CountResult']
export type ResearchAnswer = Schemas['ResearchAnswer']
export type QualityReport = Schemas['QualityReport']
export type FileReport = Schemas['FileReport']
export type BadInputTest = Schemas['BadInputTest']
export type ErrorCode = Schemas['ErrorResponse']['code']
export type LabOperator = NonNullable<CohortRequest['operator']>
