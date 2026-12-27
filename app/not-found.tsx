import Link from 'next/link'

export default function NotFound() {
  return (
    <main id="content" className="mx-auto max-w-6xl px-4 pb-24 pt-16 sm:px-6 sm:pt-24">
      <p className="eyebrow">Page not found</p>
      <h1 className="page-title mt-3">This page is not in the record.</h1>
      <p className="lede mt-4 max-w-xl">
        The address may be mistyped, or the page may have moved. The explorer and the method are the two places to go
        from here.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/explore" className="btn btn-primary">
          Open the explorer
        </Link>
        <Link href="/" className="btn btn-secondary">
          Back to home
        </Link>
      </div>
    </main>
  )
}
