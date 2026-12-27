import type { ProblemCode } from '@/lib/api/client'

const COPY: Partial<Record<ProblemCode, { title: string; body: string }>> = {
  no_dataset: {
    title: 'No dataset has been published yet',
    body: 'Run the data pipeline, then load this page again.',
  },
  database_unavailable: {
    title: 'The database is not answering',
    body: 'The counting service is running, but it cannot reach its database. Try again shortly.',
  },
  unreachable: {
    title: 'The counting service is not answering',
    body: 'Check that the backend is running, then load this page again.',
  },
}

export function ServiceNotice({ problem }: { problem: ProblemCode }) {
  const { title, body } = COPY[problem] ?? {
    title: 'Something went wrong',
    body: 'The counting service could not complete this request. Try again shortly.',
  }
  return (
    <main id="content" className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20" data-problem={problem}>
      <p className="eyebrow">Temporarily unavailable</p>
      <h1 className="page-title mt-3">{title}</h1>
      <p className="lede mt-4 max-w-2xl">{body}</p>
    </main>
  )
}
