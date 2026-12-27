import type { QualityReport } from '@/lib/api/types'
import { METHOD_VERSION } from './catalogue'

// Reference quality figures for the in-repo service. The clinical backend
// returns the same shape from `GET /quality`.
const REFERENCE_QUALITY: QualityReport = {
  methodVersion: METHOD_VERSION,
  generatedAt: '2026-12-19T06:15:00.000Z',
  sources: [
    {
      id: 'primary-care',
      name: 'Primary care records',
      description:
        'Coded diagnoses, measurements and referrals from general practice. It also defines the registered population against which every count is evaluated.',
      coverageStart: '2019-01-01',
      coverageEnd: '2026-11-30',
      refreshedAt: '2026-12-18T05:40:00.000Z',
      people: 2_479_105,
      records: 412_806_530,
      completeness: 0.982,
      measures: [
        { label: 'Coded diagnoses complete', value: 98.2, unit: '%' },
        { label: 'Smoking status recorded', value: 96.4, unit: '%' },
        { label: 'Latest measurement within 12 months', value: 84.1, unit: '%' },
        { label: 'Median days from event to record', value: 2, unit: 'days' },
      ],
      gaps: [
        'Free-text consultation notes are excluded from the record.',
        'About 1.8% of registered patients have no diagnosis codes in the coverage period.',
        'Practices on the legacy coding system contribute diagnoses only, not measurements.',
      ],
    },
    {
      id: 'hospital-episodes',
      name: 'Hospital episodes',
      description:
        'Admitted patient care: spells, diagnoses and procedures from NHS trusts, including day-case activity.',
      coverageStart: '2019-01-01',
      coverageEnd: '2026-10-31',
      refreshedAt: '2026-12-09T04:10:00.000Z',
      people: 1_612_740,
      records: 9_486_210,
      completeness: 0.964,
      measures: [
        { label: 'Diagnosis codes complete', value: 96.4, unit: '%' },
        { label: 'Procedure codes complete', value: 92.8, unit: '%' },
        { label: 'Median days from discharge to record', value: 27, unit: 'days' },
      ],
      gaps: [
        'Day-case activity from two independent providers arrives without procedure codes.',
        'A five-week lag applies to the most recent month; November 2026 is not yet held.',
        'Deaths after discharge are reconciled monthly rather than in real time.',
      ],
    },
    {
      id: 'prescribing',
      name: 'Prescribing and dispensing',
      description:
        'Community prescriptions dispensed in England, linked to the registered patient and coded to the drug dictionary.',
      coverageStart: '2019-01-01',
      coverageEnd: '2026-11-30',
      refreshedAt: '2026-12-16T05:00:00.000Z',
      people: 2_380_412,
      records: 128_940_775,
      completeness: 0.991,
      measures: [
        { label: 'Items linked to a drug code', value: 99.1, unit: '%' },
        { label: 'Quantity and dose complete', value: 98.6, unit: '%' },
        { label: 'Registered patients with at least one item', value: 95.9, unit: '%' },
      ],
      gaps: [
        'Over-the-counter purchases are not included.',
        'Hospital-initiated prescriptions appear only when dispensed in the community.',
        'Courses shorter than 28 days may be missing where a hospital manages dispensing.',
      ],
    },
    {
      id: 'laboratory',
      name: 'Laboratory results',
      description:
        'Numerical results for the tests offered in the explorer, with units and reference ranges.',
      coverageStart: '2020-01-01',
      coverageEnd: '2026-11-30',
      refreshedAt: '2026-12-19T05:30:00.000Z',
      people: 2_204_388,
      records: 64_317_902,
      completeness: 0.957,
      measures: [
        { label: 'Results with a unit', value: 99.6, unit: '%' },
        { label: 'Results with a reference range', value: 94.2, unit: '%' },
        { label: 'Registered patients with at least one result', value: 88.8, unit: '%' },
      ],
      gaps: [
        'Results from independent laboratories are excluded until a data-sharing agreement is in place.',
        'Screening results are held in a separate extract and are not counted here.',
        'Results before January 2020 are not included.',
      ],
    },
    {
      id: 'deaths',
      name: 'Death registrations',
      description:
        'Registered deaths reconciled against the patient record so that deceased patients are not counted as current.',
      coverageStart: '2019-01-01',
      coverageEnd: '2026-11-30',
      refreshedAt: '2026-12-11T05:20:00.000Z',
      people: 86_214,
      records: 86_214,
      completeness: 0.998,
      measures: [
        { label: 'Registrations matched to a registered patient', value: 99.8, unit: '%' },
        { label: 'Median days from registration to record', value: 18, unit: 'days' },
      ],
      gaps: ['Cause of death is provisional for the most recent three months.'],
    },
  ],
  notes: [
    'Completeness is the share of records in scope that carry the field a count depends on. It is not a measure of clinical accuracy.',
    'Dates show when an extract was last refreshed in the platform, not when the source last changed.',
    'Coverage is the period from which events are held. Events before 2019 are not included.',
    'Quality figures are descriptive. They do not change how counts are disclosed.',
  ],
}

export function getReferenceQualityReport(): QualityReport {
  return structuredClone(REFERENCE_QUALITY)
}
