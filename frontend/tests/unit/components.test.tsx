/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QuestionBuilder } from '@/components/explore/question-builder'
import { ResultPanel } from '@/components/explore/result-panel'
import { ServiceNotice } from '@/components/service-notice'
import { emptyQuery, parseExploreQuery } from '@/lib/explore/query'
import { catalog } from '../catalog'

function renderBuilder(search: string) {
  const onApply = vi.fn()
  const query = parseExploreQuery(new URLSearchParams(search), catalog)
  const view = render(<QuestionBuilder catalog={catalog} query={query} pending={false} onApply={onApply} />)
  return { ...view, onApply, query }
}

describe('QuestionBuilder', () => {
  it('cannot run without a filter', () => {
    renderBuilder('')
    expect(screen.getByRole('button', { name: 'Run count' })).toBeDisabled()
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('Add at least one filter')
  })

  it('offers each filter once', () => {
    const { onApply, query } = renderBuilder('c=44054006')
    expect(screen.queryByRole('button', { name: 'Add a diagnosis' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add a drug' }))
    expect(onApply).toHaveBeenCalledWith({ ...query, drug: 'metformin' })
  })

  it('changes, removes and clears filters', () => {
    const { onApply, query } = renderBuilder('c=44054006&d=metformin')
    fireEvent.change(screen.getByLabelText('Diagnosis'), { target: { value: '59621000' } })
    expect(onApply).toHaveBeenLastCalledWith({ ...query, diagnosis: '59621000' })
    fireEvent.click(screen.getByRole('button', { name: 'Remove the drug' }))
    expect(onApply).toHaveBeenLastCalledWith({ ...query, drug: null })
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onApply).toHaveBeenLastCalledWith(emptyQuery())
  })

  it('asks about a typed value only when typing is finished', () => {
    const { onApply } = renderBuilder('lab=4548-4:gt:5.7')
    const input = screen.getByLabelText('Value for Hemoglobin A1c (%)')
    fireEvent.change(input, { target: { value: '6' } })
    fireEvent.change(input, { target: { value: '6.5' } })
    expect(onApply).not.toHaveBeenCalled()
    fireEvent.blur(input)
    expect(onApply).toHaveBeenCalledTimes(1)
    expect(onApply.mock.calls[0]?.[0].lab).toEqual({ code: '4548-4', operator: '>', value: 6.5 })
  })

  it('uses a value typed just before pressing Enter', () => {
    const { onApply, container } = renderBuilder('lab=4548-4:gt:5.7')
    fireEvent.change(screen.getByLabelText('Value for Hemoglobin A1c (%)'), { target: { value: '7' } })
    fireEvent.submit(container.querySelector('form') as HTMLFormElement)
    expect(onApply.mock.calls[0]?.[0].lab.value).toBe(7)
  })

  it('puts the last value back when the box is left empty', () => {
    const { onApply } = renderBuilder('lab=4548-4:gt:5.7')
    const input = screen.getByLabelText('Value for Hemoglobin A1c (%)')
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.blur(input)
    expect(onApply).not.toHaveBeenCalled()
    expect(input).toHaveValue(5.7)
  })
})

describe('ResultPanel', () => {
  it('shows a released count', () => {
    render(<ResultPanel question="Q" result={{ status: 'ok', patients: 1234 }} followUps={[]} />)
    expect(screen.getByTestId('result-count')).toHaveTextContent('1,234')
  })

  it('explains a refusal without a number', () => {
    render(
      <ResultPanel question="Q" result={{ status: 'refused', reason: 'Fewer than 10 patients match.' }} followUps={[]} />,
    )
    expect(screen.getByTestId('refusal')).toHaveTextContent('Fewer than 10 patients match.')
    expect(screen.queryByTestId('result-count')).not.toBeInTheDocument()
  })

  it('waits for a question', () => {
    render(<ResultPanel question="Q" result={null} followUps={[]} />)
    expect(screen.getByText(/the count appears here/)).toBeInTheDocument()
  })
})

describe('ServiceNotice', () => {
  it.each([
    ['no_dataset', 'No dataset has been published yet'],
    ['database_unavailable', 'The database is not answering'],
    ['unreachable', 'The counting service is not answering'],
    ['internal_error', 'Something went wrong'],
  ] as const)('explains %s', (problem, title) => {
    render(<ServiceNotice problem={problem} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)
  })
})
