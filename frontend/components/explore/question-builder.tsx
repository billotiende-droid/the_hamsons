'use client'

import { useRef, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import type { Catalog, Choice } from '@/lib/api/types'
import { labelFor } from '@/lib/explore/describe'
import {
  OPERATORS,
  OPERATOR_WORDS,
  emptyQuery,
  filterCount,
  labParam,
  parseLabValue,
  type ExploreQuery,
} from '@/lib/explore/query'
import { startingLab, suggestedDiagnosis, suggestedDrug, suggestedLab } from '@/lib/explore/suggestions'

interface QuestionBuilderProps {
  catalog: Catalog
  query: ExploreQuery
  pending: boolean
  onApply: (next: ExploreQuery) => void
}

export function QuestionBuilder({ catalog, query, pending, onApply }: QuestionBuilderProps) {
  const valueInput = useRef<HTMLInputElement>(null)
  const { lab } = query
  const filters = filterCount(query)

  const newDiagnosis = query.diagnosis ? null : suggestedDiagnosis(catalog)
  const newDrug = query.drug ? null : suggestedDrug(catalog)
  const newLab = lab ? null : suggestedLab(catalog)

  /** The question with whatever is typed in the value box, or the last good value if it isn't a number. */
  function withTypedValue(): ExploreQuery {
    if (!lab) return query
    return { ...query, lab: { ...lab, value: parseLabValue(valueInput.current?.value ?? '') ?? lab.value } }
  }

  // The value is applied when typing is finished, so 5.7 doesn't first ask about 5.
  function finishTyping() {
    const next = withTypedValue()
    if (lab && next.lab && next.lab.value !== lab.value) onApply(next)
    else if (lab && valueInput.current) valueInput.current.value = String(lab.value)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onApply(withTypedValue())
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
        {filters > 0 && (
          <button type="button" className="btn-quiet -mr-2 shrink-0" onClick={() => onApply(emptyQuery())}>
            Clear
          </button>
        )}
      </div>

      <div className="mt-6">
        {query.diagnosis && (
          <ChoiceRow
            id="diagnosis"
            name="c"
            label="Diagnosis"
            choices={catalog.diagnoses}
            value={query.diagnosis}
            onChange={(diagnosis) => onApply({ ...query, diagnosis })}
          />
        )}
        {query.drug && (
          <ChoiceRow
            id="drug"
            name="d"
            label="Drug"
            choices={catalog.drugs}
            value={query.drug}
            onChange={(drug) => onApply({ ...query, drug })}
          />
        )}

        {lab && (
          <div className="filter-row">
            <label className="field-tag" htmlFor="lab">
              Lab test
            </label>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <select
                id="lab"
                className="field-control min-w-0 flex-1 basis-full"
                value={lab.code}
                onChange={(event) => onApply({ ...query, lab: startingLab(event.target.value) })}
              >
                <Options choices={catalog.labs} />
              </select>
              <select
                aria-label="Comparison"
                className="field-control w-auto"
                value={lab.operator}
                onChange={(event) => {
                  const operator = OPERATORS.find((item) => item === event.target.value)
                  if (operator) onApply({ ...query, lab: { ...lab, operator } })
                }}
              >
                {OPERATORS.map((operator) => (
                  <option key={operator} value={operator}>
                    {OPERATOR_WORDS[operator]}
                  </option>
                ))}
              </select>
              <input
                key={labParam(lab)}
                ref={valueInput}
                type="number"
                step="any"
                inputMode="decimal"
                aria-label={`Value for ${labelFor(catalog.labs, lab.code)}`}
                className="field-control w-28 text-right tabular-nums"
                defaultValue={lab.value}
                onBlur={finishTyping}
              />
            </div>
            <RemoveButton label="Remove the lab test" onClick={() => onApply({ ...query, lab: null })} />
          </div>
        )}
      </div>

      {/* Keeps the form usable without JavaScript. */}
      {lab && <input type="hidden" name="lab" value={labParam(lab)} />}

      {(newDiagnosis || newDrug || newLab) && (
        <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Add a filter">
          <span className="field-tag mr-1">Add</span>
          {newDiagnosis && (
            <AddButton label="Diagnosis" onClick={() => onApply({ ...query, diagnosis: newDiagnosis })} />
          )}
          {newDrug && <AddButton label="Drug" onClick={() => onApply({ ...query, drug: newDrug })} />}
          {newLab && <AddButton label="Lab test" onClick={() => onApply({ ...query, lab: newLab })} />}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/70 pt-5">
        <p className="text-sm text-ink-muted" data-testid="filter-summary">
          {filters === 0
            ? 'Add at least one filter to get a count.'
            : `${filters} ${filters === 1 ? 'filter' : 'filters'} on the question.`}
        </p>
        <button
          type="submit"
          className="btn btn-primary h-10 shrink-0 px-4"
          disabled={pending || filters === 0}
          aria-busy={pending || undefined}
        >
          {pending ? 'Counting…' : 'Run count'}
        </button>
      </div>
    </form>
  )
}

function Options({ choices }: { choices: Choice[] }) {
  return choices.map((choice) => (
    <option key={choice.code} value={choice.code}>
      {choice.label}
    </option>
  ))
}

interface ChoiceRowProps {
  id: string
  /** The URL parameter, used when the form is sent without JavaScript. */
  name: string
  label: string
  choices: Choice[]
  value: string
  onChange: (code: string | null) => void
}

function ChoiceRow({ id, name, label, choices, value, onChange }: ChoiceRowProps) {
  return (
    <div className="filter-row">
      <label className="field-tag" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        name={name}
        className="field-control min-w-0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <Options choices={choices} />
      </select>
      <RemoveButton label={`Remove the ${label.toLowerCase()}`} onClick={() => onChange(null)} />
    </div>
  )
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="icon-button" aria-label={label} onClick={onClick}>
      <X className="size-4" aria-hidden="true" />
    </button>
  )
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="add-filter" aria-label={`Add a ${label.toLowerCase()}`} onClick={onClick}>
      <Plus className="size-3.5" aria-hidden="true" />
      {label}
    </button>
  )
}
