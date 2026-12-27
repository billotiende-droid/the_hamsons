/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QuestionBuilder } from '@/components/explore/question-builder'
import { emptyQuery, parseExploreQuery, type ExploreQuery } from '@/lib/explore/query'
import { getReferenceCatalogue } from '@/lib/server/catalogue'

const catalogue = getReferenceCatalogue()
const parse = (search: string) => parseExploreQuery(new URLSearchParams(search), catalogue)

function renderBuilder(query: ExploreQuery, onApply = vi.fn()) {
  const view = render(
    <QuestionBuilder catalogue={catalogue} query={query} pending={false} onApply={onApply} />,
  )
  return { ...view, onApply }
}

describe('QuestionBuilder', () => {
  it('starts an empty question with a summary and every add option', () => {
    renderBuilder(emptyQuery())

    expect(screen.getByRole('heading', { name: 'Question builder' })).toBeInTheDocument()
    expect(screen.getByTestId('filter-summary')).toHaveTextContent(
      'No filters. This counts everyone in the record.',
    )
    expect(screen.getByRole('button', { name: 'Add a condition' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a drug' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a lab test' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add an age range' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a sex filter' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Run count' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
  })

  it('adds the first condition in the catalogue', () => {
    const { onApply } = renderBuilder(emptyQuery())

    fireEvent.click(screen.getByRole('button', { name: 'Add a condition' }))

    expect(onApply).toHaveBeenCalledTimes(1)
    expect(onApply.mock.calls[0]?.[0].conditions).toEqual(['type-2-diabetes'])
  })

  it('adds a laboratory test that suits the question', () => {
    const { onApply } = renderBuilder(parse('c=chronic-kidney-disease'))

    fireEvent.click(screen.getByRole('button', { name: 'Add a lab test' }))

    expect(onApply.mock.calls[0]?.[0].lab).toEqual({ test: 'egfr', operator: 'lte', value: 45 })
  })

  it('replaces a condition when its select changes', () => {
    const { onApply } = renderBuilder(parse('c=type-2-diabetes&d=metformin'))

    fireEvent.change(screen.getByLabelText('Condition'), { target: { value: 'asthma' } })

    expect(onApply.mock.calls[0]?.[0]).toMatchObject({
      conditions: ['asthma'],
      drugs: ['metformin'],
    })
  })

  it('removes a drug filter with its labelled button', () => {
    const { onApply } = renderBuilder(parse('c=type-2-diabetes&d=metformin'))

    fireEvent.click(screen.getByRole('button', { name: 'Remove Metformin' }))

    expect(onApply.mock.calls[0]?.[0].drugs).toEqual([])
  })

  it('edits the laboratory value within the test range', () => {
    const { onApply } = renderBuilder(parse('c=type-2-diabetes&lab=hba1c:gte:58'))

    fireEvent.change(screen.getByLabelText('HbA1c value in mmol/mol'), { target: { value: '64' } })

    expect(onApply.mock.calls[0]?.[0].lab).toEqual({ test: 'hba1c', operator: 'gte', value: 64 })
  })

  it('clamps a laboratory value entered above the test maximum', () => {
    const { onApply } = renderBuilder(parse('lab=hba1c:gte:58'))

    fireEvent.change(screen.getByLabelText('HbA1c value in mmol/mol'), { target: { value: '900' } })

    expect(onApply.mock.calls[0]?.[0].lab).toMatchObject({ value: 150 })
  })

  it('switches the laboratory comparison', () => {
    const { onApply } = renderBuilder(parse('lab=egfr:lte:45'))

    fireEvent.change(screen.getByLabelText('Comparison'), { target: { value: 'gte' } })

    expect(onApply.mock.calls[0]?.[0].lab).toMatchObject({ operator: 'gte' })
  })

  it('restricts the age range when a new minimum would overtake the maximum', () => {
    const { onApply } = renderBuilder(parse('age=40-60'))

    fireEvent.change(screen.getByLabelText('Youngest age'), { target: { value: '65' } })

    expect(onApply.mock.calls[0]?.[0].age).toEqual({ min: 65, max: 70 })
  })

  it('re-emits the current question when the form is submitted', () => {
    const query = parse('c=asthma&sex=female')
    const { onApply, container } = renderBuilder(query)

    fireEvent.submit(container.querySelector('form') as HTMLFormElement)

    expect(onApply).toHaveBeenCalledWith(query)
  })

  it('clears every filter', () => {
    const { onApply } = renderBuilder(parse('c=asthma&d=salbutamol&age=20-40'))

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))

    expect(onApply).toHaveBeenCalledWith(emptyQuery())
  })

  it('keeps hidden mirrors of the lab and age so the form works without JavaScript', () => {
    const { container } = renderBuilder(parse('lab=egfr:lte:45&age=40-60'))

    expect(container.querySelector('input[name="lab"]')).toHaveValue('egfr:lte:45')
    expect(container.querySelector('input[name="age"]')).toHaveValue('40-60')
  })
})
