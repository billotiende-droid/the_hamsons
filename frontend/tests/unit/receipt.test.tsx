/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnswerReceipt } from '@/components/receipt'
import { loadAnswer } from '@/lib/api/answer'
import type { ApiClient } from '@/lib/api/client'
import type { CountResult, Meta, QualityReport } from '@/lib/api/types'
import { parseExploreQuery } from '@/lib/explore/query'
import { exploreReceipt, receiptText, researchReceipt } from '@/lib/receipt'
import { catalog } from '../catalog'

const meta: Meta = {
  api_version: '1.0.0',
  dataset_id: 'dataset-one',
  published_at: '2026-12-27T23:32:34Z',
  is_sample: false,
  minimum_count: 10,
}
const file = (read: number, kept: number) => ({ read, kept, rejected: {}, changed: {} })
const report: QualityReport = {
  files: {
    patients: file(3539, 3539),
    conditions: file(35874, 35874),
    medications: file(371210, 371200),
    observations: file(1480409, 1464480),
  },
  dates_shifted: true,
  text_columns_checked_for_leaks: 7,
  run_seconds: 1,
}
const source = { meta, catalog, report }
const answer: CountResult = { status: 'ok', patients: 1234 }
const refusal: CountResult = { status: 'refused', reason: 'Fewer than 10 patients match.' }
const ask = (search: string) => parseExploreQuery(new URLSearchParams(search), catalog)
const ALL = 'c=44054006&d=metformin&lab=4548-4:gt:5.7'

describe('receipt text', () => {
  it('describes an answer', () => {
    const text = receiptText(exploreReceipt(ask(ALL), answer, source))
    expect(text).toContain('Result: 1,234 patients')
    expect(text).toContain('Diagnosis: Diabetes (SNOMED 44054006)')
    expect(text).toContain('catalog code metformin')
    expect(text).toMatch(/Hemoglobin A1c, any result .* 5\.7 \(LOINC 4548-4, unit %\)/)
    expect(text).toContain('on any date')
    expect(text).toContain('ID: dataset-one')
    expect(text).toContain('27 December 2026')
    expect(text).toContain('Observations: 1,480,409 rows read, 15,929 removed')
    expect(text).not.toContain('Sample data')
  })

  it('words a refusal the same way, and changes nothing else', () => {
    const refused = receiptText(exploreReceipt(ask(ALL), refusal, source))
    const answered = receiptText(exploreReceipt(ask(ALL), answer, source))
    expect(refused).toContain('Result: Refused: fewer than 10 patients match\n')
    expect(refused).toBe(answered.replace('1,234 patients', 'Refused: fewer than 10 patients match'))
  })

  it('follows a filter change, listing only the files used', () => {
    const text = receiptText(exploreReceipt(ask('d=lisinopril'), answer, source))
    expect(text).toContain('Drug: lisinopril')
    expect(text).toContain('Medications: 371,210 rows read, 10 removed')
    expect(text).not.toMatch(/Diagnosis:|Lab test:|Conditions:|Observations:/)
  })

  it('gives the rules of the research question', () => {
    const text = receiptText(researchReceipt('The question?', answer, source))
    expect(text).toContain('18 or over on their first metformin date')
    expect(text).toContain('later day than the first metformin date')
    expect(text).toMatch(/Patients:[^]*Conditions:[^]*Medications:[^]*Observations:/)
  })
})

describe('loadAnswer', () => {
  function apiWith(ids: string[]) {
    const getMeta = vi.fn(async () => ({ ...meta, dataset_id: ids.shift() ?? 'last' }))
    return { getMeta, getCatalog: async () => catalog, getQualityReport: async () => report } as unknown as ApiClient
  }

  it('asks again when a new dataset is published part-way', async () => {
    const question = vi.fn(async () => answer)
    const loaded = await loadAnswer(apiWith(['one', 'two', 'two', 'two']), question)
    expect(question).toHaveBeenCalledTimes(2)
    expect(loaded.meta.dataset_id).toBe('two')
  })

  it('gives up when the dataset keeps changing', async () => {
    await expect(loadAnswer(apiWith(['1', '2', '3', '4', '5', '6']), async () => answer)).rejects.toThrow()
  })
})

describe('AnswerReceipt', () => {
  afterEach(() => vi.unstubAllGlobals())
  const receipt = exploreReceipt(ask(ALL), refusal, { ...source, meta: { ...meta, is_sample: true } })

  it('labels sample data and copies what it shows', async () => {
    const writeText = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    render(<AnswerReceipt receipt={receipt} />)
    fireEvent.click(screen.getByText('Answer receipt'))
    expect(screen.getAllByText('Sample data').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Copy receipt' }))
    expect(await screen.findByText('Receipt copied.')).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(receiptText(receipt))
    expect(receiptText(receipt)).toContain('(Sample data)')
  })

  it('says when copying is blocked', async () => {
    vi.stubGlobal('navigator', {})
    render(<AnswerReceipt receipt={receipt} />)
    fireEvent.click(screen.getByText('Answer receipt'))
    fireEvent.click(screen.getByRole('button', { name: 'Copy receipt' }))
    expect(await screen.findByText(/blocked copying/)).toBeInTheDocument()
  })
})
