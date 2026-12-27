import type { Catalog } from '@/lib/api/types'

export const catalog: Catalog = {
  diagnoses: [
    { code: '59621000', label: 'Hypertension' },
    { code: '44054006', label: 'Diabetes' },
  ],
  drugs: [
    { code: 'lisinopril', label: 'lisinopril' },
    { code: 'metformin', label: 'metformin' },
    { code: 'acetaminophen/hydrocodone', label: 'acetaminophen/hydrocodone' },
  ],
  labs: [
    { code: '8302-2', label: 'Body Height (cm)' },
    { code: '4548-4', label: 'Hemoglobin A1c (%)' },
  ],
}
