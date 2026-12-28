'use client'

import { useState } from 'react'
import { ChevronDown, Copy, Printer } from 'lucide-react'
import { receiptText, type Receipt } from '@/lib/receipt'

/** Closed until asked for. Closing it also means the browser prints the whole page as usual. */
export function AnswerReceipt({ receipt }: { receipt: Receipt }) {
  const [message, setMessage] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(receiptText(receipt))
      setMessage('Receipt copied.')
    } catch {
      setMessage('Your browser blocked copying. Select the text and copy it instead.')
    }
  }

  return (
    <details className="receipt group mt-6 border-t border-ink/10 pt-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-2 [&::-webkit-details-marker]:hidden">
        <h3 className="text-[15px] font-medium text-ink">Answer receipt</h3>
        <ChevronDown
          className="receipt-screen-only size-4 text-action transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>

      <div className="mt-2 flex items-start justify-between gap-4">
        <p className="text-xl font-semibold tracking-[-0.01em] text-ink" data-testid="receipt-result">
          {receipt.result}
        </p>
        {receipt.isSample && <span className="status-pill shrink-0 bg-action-tint text-action-strong">Sample data</span>}
      </div>

      {receipt.sections.map(({ title, lines }) => (
        <div key={title} className="receipt-section mt-5 border-t border-ink/10 pt-4">
          <h4 className="eyebrow">{title}</h4>
          <ul className="mt-2 space-y-1 break-words text-sm leading-relaxed text-ink">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ))}

      <div className="receipt-screen-only mt-6 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-secondary h-10 px-4" onClick={copy}>
          <Copy className="size-4" aria-hidden="true" />
          Copy receipt
        </button>
        <button type="button" className="btn btn-secondary h-10 px-4" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden="true" />
          Print
        </button>
        <p role="status" className="text-sm text-ink-muted">
          {message}
        </p>
      </div>
    </details>
  )
}
