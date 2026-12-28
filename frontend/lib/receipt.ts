import type { Answer } from '@/lib/api/answer'
import type { Catalog, CountResult, QualityReport } from '@/lib/api/types'
import { labelFor } from '@/lib/explore/describe'
import { OPERATOR_WORDS, type ExploreQuery, type LabFilter } from '@/lib/explore/query'
import { RESEARCH_FILTERS } from '@/lib/explore/suggestions'
import { formatCount, formatDate, formatRule } from '@/lib/format'

/** Finished text, not live data: the page shows it and "Copy receipt" copies it, so the two always agree. */
export interface Receipt {
  result: string
  isSample: boolean
  sections: { title: string; lines: string[] }[]
}

type FileName = 'patients' | 'conditions' | 'medications' | 'observations'
type Source = Omit<Answer<unknown>, 'answer'>

export function exploreReceipt(query: ExploreQuery, result: CountResult, source: Source): Receipt {
  return build(query, result, source, null, [
    'Any matching record counts, on any date.',
    'A patient must match every filter, and is counted once.',
  ])
}

export function researchReceipt(question: string, result: CountResult, source: Source): Receipt {
  return build(RESEARCH_FILTERS, result, source, question, [
    'The patient was 18 or over on their first metformin date.',
    'The diabetes diagnosis can be on any date.',
    'At least one HbA1c above 5.7% was on a later day than the first metformin date. The same day does not count.',
    'Each patient is counted once.',
  ])
}

export function receiptText(receipt: Receipt): string {
  const sections = receipt.sections.map(({ title, lines }) => [title, ...lines.map((line) => `- ${line}`)].join('\n'))
  const heading = `The Hamsons: answer receipt${receipt.isSample ? ' (Sample data)' : ''}`
  return [heading, `Result: ${receipt.result}`, ...sections].join('\n\n')
}

function build(
  query: ExploreQuery,
  result: CountResult,
  { meta, catalog, report }: Source,
  question: string | null,
  counting: string[],
): Receipt {
  const minimum = meta.minimum_count
  return {
    // The refusal is fixed text, so nothing in the receipt depends on the number that was withheld.
    result:
      result.status === 'ok'
        ? `${formatCount(result.patients)} patients`
        : `Refused: fewer than ${minimum} patients match`,
    isSample: meta.is_sample,
    sections: [
      ...(question ? [{ title: 'Question', lines: [question] }] : []),
      { title: 'Filters', lines: filterLines(query, catalog) },
      { title: 'How patients were counted', lines: counting },
      {
        title: 'Dataset',
        lines: [
          ...(meta.is_sample ? ['Sample data'] : []),
          `ID: ${meta.dataset_id}`,
          `Published: ${formatDate(meta.published_at)}`,
        ],
      },
      { title: 'Source files used', lines: fileLines(query, report) },
      {
        title: 'Privacy rules',
        lines: [
          `Counts under ${minimum}, including zero, are refused.`,
          'Patient IDs are made up. Names, addresses, birth dates and other ID numbers are not published.',
          ...(report.dates_shifted ? ["Each patient's dates are all shifted by the same number of days."] : []),
          `${report.text_columns_checked_for_leaks} text columns were searched for original identities before publishing.`,
        ],
      },
    ],
  }
}

function filterLines(query: ExploreQuery, catalog: Catalog): string[] {
  const lines: string[] = []
  if (query.diagnosis) {
    lines.push(`Diagnosis: ${labelFor(catalog.diagnoses, query.diagnosis)} (SNOMED ${query.diagnosis})`)
  }
  if (query.drug) {
    lines.push(`Drug: ${labelFor(catalog.drugs, query.drug)}, alone or in a combination (catalog code ${query.drug})`)
  }
  if (query.lab) lines.push(labLine(query.lab, catalog))
  return lines
}

/** The catalog puts the unit in brackets at the end of the label. */
function labLine(lab: LabFilter, catalog: Catalog): string {
  const label = labelFor(catalog.labs, lab.code)
  const [, name, unit] = /^(.*) \(([^()]+)\)$/.exec(label) ?? [null, label, 'not stated']
  return `Lab test: ${name}, any result ${OPERATOR_WORDS[lab.operator]} ${lab.value} (LOINC ${lab.code}, unit ${unit})`
}

/** The patients file is always used: records of unknown patients are removed. */
function fileLines(query: ExploreQuery, report: QualityReport): string[] {
  const used: FileName[] = ['patients']
  if (query.diagnosis) used.push('conditions')
  if (query.drug) used.push('medications')
  if (query.lab) used.push('observations')
  return used.flatMap((name) => {
    const file = report.files[name]
    if (!file) return []
    return `${formatRule(name)}: ${formatCount(file.read)} rows read, ${formatCount(file.read - file.kept)} removed`
  })
}
