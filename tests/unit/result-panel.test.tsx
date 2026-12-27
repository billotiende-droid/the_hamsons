/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { RefusedCount, ReleasedCount } from '@/lib/api/types'
import { ResultPanel } from '@/components/explore/result-panel'
import { getFollowUps } from '@/lib/explore/follow-ups'
import { parseExploreQuery } from '@/lib/explore/query'
import { getReferenceCatalogue } from '@/lib/server/catalogue'

vi.mock('next/link', async () => {
  const React = await import('react')
  return {
    default: function MockLink({
      href,
      children,
      ...rest
    }: { href: string; children: React.ReactNode } & Record<string, unknown>) {
      return React.createElement('a', { href, ...rest }, children)
    },
  }
})

const catalogue = getReferenceCatalogue()

function released(count: number): ReleasedCount {
  return {
    outcome: 'released',
    count,
    rounding: 5,
    threshold: 10,
    queryId: 'abcdef012345',
    methodVersion: '2.3',
    computedAt: '2026-12-27T10:00:00.000Z',
  }
}

const refused: RefusedCount = {
  outcome: 'refused',
  rule: 'below_threshold',
  threshold: 10,
  queryId: 'abcdef012345',
  methodVersion: '2.3',
  computedAt: '2026-12-27T10:00:00.000Z',
}

describe('ResultPanel', () => {
  it('shows a released count with tabular figures, the question and two follow-ups', () => {
    const query = parseExploreQuery(
      new URLSearchParams('c=type-2-diabetes&d=metformin&age=40-60'),
      catalogue,
    )
    const result = released(30_210)
    const followUps = getFollowUps(query, result, catalogue)

    render(
      <ResultPanel query={query} result={result} catalogue={catalogue} followUps={followUps} />,
    )

    const panel = screen.getByRole('region', { name: /30,210 people match this question/ })
    expect(panel).toHaveAttribute('data-outcome', 'released')
    expect(screen.getByTestId('result-count')).toHaveTextContent('30,210')
    expect(screen.getByText('Released')).toBeInTheDocument()
    expect(
      screen.getByText('People aged 40 to 60 with type 2 diabetes, prescribed metformin.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Rounded to the nearest 5. Counts below 10 are withheld.')).toBeInTheDocument()

    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(2)
    expect(screen.getByRole('link', { name: /Add a lab test/ })).toHaveAttribute(
      'href',
      expect.stringContaining('lab=hba1c'),
    )
    expect(screen.getByRole('link', { name: /Remove the drug filter/ })).toBeInTheDocument()
    expect(screen.queryByTestId('refusal')).not.toBeInTheDocument()
  })

  it('keeps a refused panel frosted and explains why without showing a count', () => {
    const query = parseExploreQuery(
      new URLSearchParams('c=coeliac-disease&c=rheumatoid-arthritis&age=40-45'),
      catalogue,
    )
    const followUps = getFollowUps(query, refused, catalogue)

    const { container } = render(
      <ResultPanel query={query} result={refused} catalogue={catalogue} followUps={followUps} />,
    )

    const panel = screen.getByRole('region', { name: 'Result: count withheld.' })
    expect(panel).toHaveAttribute('data-outcome', 'refused')
    expect(container.querySelector('.specimen')).toHaveAttribute('data-state', 'refused')
    expect(screen.getByText('Withheld')).toBeInTheDocument()
    expect(screen.getByText('Count withheld')).toBeInTheDocument()
    expect(screen.getByTestId('refusal')).toHaveTextContent('Fewer than 10 people match this question')
    expect(screen.queryByTestId('result-count')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Widen the age range/ })).toHaveAttribute(
      'href',
      expect.stringContaining('age=20-65'),
    )
    expect(screen.getByRole('link', { name: /Remove a condition/ })).toBeInTheDocument()
  })
})
