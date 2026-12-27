export default function ExploreLoading() {
  return (
    <main id="content" className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-14" aria-busy="true">
      <p role="status" className="sr-only">
        Loading the explorer.
      </p>
      <div aria-hidden="true">
        <div className="h-3 w-16 rounded bg-ink/10" />
        <div className="mt-4 h-10 w-2/3 max-w-xl rounded-lg bg-ink/10" />
        <div className="mt-4 h-5 w-full max-w-2xl rounded bg-ink/10" />
        <div className="mt-6 flex flex-wrap gap-2">
          <div className="h-9 w-56 rounded-full bg-ink/10" />
          <div className="h-9 w-64 rounded-full bg-ink/10" />
        </div>
        <div className="mt-10 grid gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <div className="glass h-[26rem] rounded-3xl" />
          <div className="glass h-[28rem] rounded-3xl" />
        </div>
      </div>
    </main>
  )
}
