'use client'

import type { FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import type { Catalogue, Sex } from '@/lib/api/types'
import { suggestedLab } from '@/lib/explore/follow-ups'
import {
  MAX_FILTERS_PER_TYPE,
  activeFilterCount,
  addCondition,
  addDrug,
  emptyQuery,
  removeCondition,
  removeDrug,
  replaceCondition,
  replaceDrug,
  setAge,
  setLab,
  setSex,
  type ExploreQuery,
} from '@/lib/explore/query'

interface QuestionBuilderProps {
  catalogue: Catalogue
  query: ExploreQuery
  pending: boolean
  onApply: (next: ExploreQuery) => void
}

const AGE_STEP = 5

function ageOptions(from: number, to: number): number[] {
  const options: number[] = []
  for (let value = from; value <= to; value += AGE_STEP) options.push(value)
  return options
}

export function QuestionBuilder({ catalogue, query, pending, onApply }: QuestionBuilderProps) {
  const conditionName = (code: string) => catalogue.conditions.find((option) => option.code === code)?.name ?? code
  const drugName = (code: string) => catalogue.drugs.find((option) => option.code === code)?.name ?? code
  const lab = query.lab
  const labTest = lab ? catalogue.labTests.find((option) => option.code === lab.test) : undefined

  const minAgeChoices = ageOptions(catalogue.ageBounds.min, catalogue.ageBounds.max - AGE_STEP)
  const maxAgeChoices = ageOptions(catalogue.ageBounds.min + AGE_STEP, catalogue.ageBounds.max)
  const ageMin = query.age?.min ?? catalogue.ageBounds.min
  const ageMax = query.age?.max ?? catalogue.ageBounds.max

  const canAddCondition = query.conditions.length < MAX_FILTERS_PER_TYPE
  const canAddDrug = query.drugs.length < MAX_FILTERS_PER_TYPE
  const nextCondition = catalogue.conditions.find((option) => !query.conditions.includes(option.code))
  const nextDrug = catalogue.drugs.find((option) => !query.drugs.includes(option.code))

  const filterCount = activeFilterCount(query)
  const showAddRow = canAddCondition || canAddDrug || !lab || !query.age || query.sex === 'any'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onApply(query)
  }

  function changeMinAge(value: number) {
    const bounds = catalogue.ageBounds
    let min = value
    let max = Math.max(ageMax, min)
    if (min >= max && min < bounds.max) {
      max = Math.min(bounds.max, min + AGE_STEP)
    }
    if (min > max) min = max
    onApply(setAge(query, min <= bounds.min && max >= bounds.max ? null : { min, max }))
  }

  function changeMaxAge(value: number) {
    const bounds = catalogue.ageBounds
    let max = value
    let min = Math.min(ageMin, max)
    if (min >= max && max > bounds.min) {
      min = Math.max(bounds.min, max - AGE_STEP)
    }
    if (min > max) max = min
    onApply(setAge(query, min <= bounds.min && max >= bounds.max ? null : { min, max }))
  }

  return (
    <form
      className="glass builder"
      method="get"
      action="/explore"
      onSubmit={handleSubmit}
      aria-labelledby="builder-heading"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="builder-heading" className="text-lg font-semibold tracking-[-0.01em] text-ink">
            Question builder
          </h2>
          <p className="mt-1 text-sm text-ink-muted">Every change updates the count.</p>
        </div>
        {filterCount > 0 && (
          <button type="button" className="btn-quiet -mr-2 shrink-0" onClick={() => onApply(emptyQuery())}>
            Clear
          </button>
        )}
      </div>

      <div className="mt-6">
        {query.conditions.map((code) => (
          <div key={code} className="filter-row">
            <label className="field-tag" htmlFor={`condition-${code}`}>
              Condition
            </label>
            <select
              id={`condition-${code}`}
              name="c"
              className="field-control min-w-0"
              value={code}
              onChange={(event) => onApply(replaceCondition(query, code, event.target.value))}
            >
              {catalogue.conditions.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove ${conditionName(code)}`}
              onClick={() => onApply(removeCondition(query, code))}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}

        {query.drugs.map((code) => (
          <div key={code} className="filter-row">
            <label className="field-tag" htmlFor={`drug-${code}`}>
              Drug
            </label>
            <select
              id={`drug-${code}`}
              name="d"
              className="field-control min-w-0"
              value={code}
              onChange={(event) => onApply(replaceDrug(query, code, event.target.value))}
            >
              {catalogue.drugs.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove ${drugName(code)}`}
              onClick={() => onApply(removeDrug(query, code))}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}

        {lab && labTest && (
          <div className="filter-row">
            <label className="field-tag" htmlFor="lab-test">
              Lab test
            </label>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <select
                id="lab-test"
                className="field-control min-w-0 flex-1 basis-36"
                value={lab.test}
                onChange={(event) => {
                  const nextTest = catalogue.labTests.find((option) => option.code === event.target.value)
                  if (!nextTest) return
                  const value = Number(
                    Math.min(nextTest.max, Math.max(nextTest.min, lab.value)).toFixed(nextTest.decimals),
                  )
                  onApply(setLab(query, { ...lab, test: nextTest.code, value }))
                }}
              >
                {catalogue.labTests.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Comparison"
                className="field-control w-auto"
                value={lab.operator}
                onChange={(event) =>
                  onApply(setLab(query, { ...lab, operator: event.target.value === 'lte' ? 'lte' : 'gte' }))
                }
              >
                <option value="gte">at least</option>
                <option value="lte">at most</option>
              </select>

              <span className="flex items-center gap-1.5">
                <input
                  key={`${lab.test}:${lab.operator}`}
                  type="number"
                  inputMode="decimal"
                  aria-label={`${labTest.name} value in ${labTest.unit}`}
                  className="field-control w-24 text-right tabular-nums"
                  defaultValue={lab.value.toFixed(labTest.decimals)}
                  min={labTest.min}
                  max={labTest.max}
                  step={labTest.step}
                  onChange={(event) => {
                    const parsed = Number(event.target.value)
                    if (event.target.value === '' || !Number.isFinite(parsed)) return
                    const clamped = Number(
                      Math.min(labTest.max, Math.max(labTest.min, parsed)).toFixed(labTest.decimals),
                    )
                    if (clamped !== lab.value) onApply(setLab(query, { ...lab, value: clamped }))
                  }}
                  onBlur={(event) => {
                    event.currentTarget.value = lab.value.toFixed(labTest.decimals)
                  }}
                />
                <span className="text-xs text-ink-muted">{labTest.unit}</span>
              </span>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove the ${labTest.name} test`}
              onClick={() => onApply(setLab(query, null))}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {query.age && (
          <div className="filter-row">
            <label className="field-tag" htmlFor="age-min">
              Age
            </label>
            <div className="flex min-w-0 items-center gap-2">
              <select
                id="age-min"
                aria-label="Youngest age"
                className="field-control min-w-0 flex-1"
                value={ageMin}
                onChange={(event) => changeMinAge(Number(event.target.value))}
              >
                {minAgeChoices.map((value) => (
                  <option key={value} value={value}>
                    {value === catalogue.ageBounds.min ? 'Any' : value}
                  </option>
                ))}
              </select>
              <span className="text-sm text-ink-muted">to</span>
              <select
                aria-label="Oldest age"
                className="field-control min-w-0 flex-1"
                value={ageMax}
                onChange={(event) => changeMaxAge(Number(event.target.value))}
              >
                {maxAgeChoices.map((value) => (
                  <option key={value} value={value}>
                    {value === catalogue.ageBounds.max ? 'Any' : value}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Remove the age range"
              onClick={() => onApply(setAge(query, null))}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {query.sex !== 'any' && (
          <div className="filter-row">
            <label className="field-tag" htmlFor="sex-filter">
              Sex
            </label>
            <select
              id="sex-filter"
              name="sex"
              className="field-control min-w-0"
              value={query.sex}
              onChange={(event) => onApply(setSex(query, event.target.value as Sex))}
            >
              {catalogue.sexOptions
                .filter((option) => option.code !== 'any')
                .map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.name}
                  </option>
                ))}
            </select>
            <button
              type="button"
              className="icon-button"
              aria-label="Remove the sex filter"
              onClick={() => onApply(setSex(query, 'any'))}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Hidden mirrors keep the form usable without JavaScript; the GET request reconstructs the question. */}
      {lab && <input type="hidden" name="lab" value={`${lab.test}:${lab.operator}:${lab.value}`} />}
      {query.age && <input type="hidden" name="age" value={`${query.age.min}-${query.age.max}`} />}

      {showAddRow && (
        <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Add a filter">
          <span className="field-tag mr-1">Add</span>
          {canAddCondition && nextCondition && (
            <button
              type="button"
              className="add-filter"
              aria-label="Add a condition"
              onClick={() => onApply(addCondition(query, nextCondition.code))}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Condition
            </button>
          )}
          {canAddDrug && nextDrug && (
            <button
              type="button"
              className="add-filter"
              aria-label="Add a drug"
              onClick={() => onApply(addDrug(query, nextDrug.code))}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Drug
            </button>
          )}
          {!lab && (
            <button
              type="button"
              className="add-filter"
              aria-label="Add a lab test"
              onClick={() => onApply(setLab(query, suggestedLab(query)))}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Lab test
            </button>
          )}
          {!query.age && (
            <button
              type="button"
              className="add-filter"
              aria-label="Add an age range"
              onClick={() => onApply(setAge(query, { min: 40, max: 60 }))}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Age range
            </button>
          )}
          {query.sex === 'any' && (
            <button
              type="button"
              className="add-filter"
              aria-label="Add a sex filter"
              onClick={() => onApply(setSex(query, 'female'))}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Sex
            </button>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/70 pt-5">
        <p className="text-sm text-ink-muted" data-testid="filter-summary">
          {filterCount === 0
            ? 'No filters. This counts everyone in the record.'
            : `${filterCount} ${filterCount === 1 ? 'filter' : 'filters'} on the question.`}
        </p>
        <button type="submit" className="btn btn-primary h-10 shrink-0 px-4" disabled={pending} aria-busy={pending || undefined}>
          {pending ? 'Counting…' : 'Run count'}
        </button>
      </div>
    </form>
  )
}
