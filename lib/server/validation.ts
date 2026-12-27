import { z } from 'zod'
import type { CountRequest } from '@/lib/api/types'
import { AGE_BOUNDS, MAX_FILTERS_PER_TYPE, getReferenceCatalogue } from './catalogue'

const catalogue = getReferenceCatalogue()
const conditionCodes = new Set(catalogue.conditions.map((condition) => condition.code))
const drugCodes = new Set(catalogue.drugs.map((drug) => drug.code))
const labTests = new Map(catalogue.labTests.map((test) => [test.code, test]))

function codeList(known: ReadonlySet<string>, noun: string) {
  return z
    .array(z.string())
    .max(MAX_FILTERS_PER_TYPE)
    .refine((codes) => new Set(codes).size === codes.length, 'Codes must not repeat.')
    .refine((codes) => codes.every((code) => known.has(code)), `Unknown ${noun} code.`)
    .default([])
}

const ageRangeSchema = z
  .strictObject({
    min: z.number().int().min(AGE_BOUNDS.min).max(AGE_BOUNDS.max),
    max: z.number().int().min(AGE_BOUNDS.min).max(AGE_BOUNDS.max),
  })
  .refine((age) => age.min <= age.max, {
    message: 'Age range minimum must not exceed its maximum.',
    path: ['min'],
  })

const labCriterionSchema = z
  .strictObject({
    test: z.string().refine((code) => labTests.has(code), 'Unknown laboratory test code.'),
    operator: z.enum(['gte', 'lte']),
    value: z.number().finite(),
  })
  .superRefine((lab, ctx) => {
    const test = labTests.get(lab.test)
    if (!test) return
    if (!test.operators.includes(lab.operator)) {
      ctx.addIssue({ code: 'custom', path: ['operator'], message: `Operator is not available for ${test.name}.` })
    }
    if (lab.value < test.min || lab.value > test.max) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: `Value must be between ${test.min} and ${test.max} ${test.unit}.`,
      })
    }
  })

export const countRequestSchema = z.strictObject({
  conditions: codeList(conditionCodes, 'condition'),
  drugs: codeList(drugCodes, 'drug'),
  lab: labCriterionSchema.optional(),
  age: ageRangeSchema.optional(),
  sex: z.enum(['any', 'female', 'male']).default('any'),
})

export interface ValidationIssue {
  path: string
  message: string
}

export class InvalidRequestError extends Error {
  readonly issues: ValidationIssue[]

  constructor(issues: ValidationIssue[]) {
    super('The request does not match the contract.')
    this.name = 'InvalidRequestError'
    this.issues = issues
  }
}

export function parseCountRequest(input: unknown): CountRequest {
  const result = countRequestSchema.safeParse(input)
  if (!result.success) {
    throw new InvalidRequestError(
      result.error.issues.map((issue) => ({
        path: issue.path.length > 0 ? issue.path.map(String).join('.') : 'request',
        message: issue.message,
      })),
    )
  }
  return result.data
}
