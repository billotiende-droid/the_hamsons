import { ImageResponse } from 'next/og'

export const alt = 'The Hamsons — ask the record a question, get a count you can defend'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          backgroundColor: '#EAF2EF',
          color: '#12312B',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -260,
            right: -200,
            width: 760,
            height: 760,
            borderRadius: 9999,
            background: 'radial-gradient(circle at 45% 45%, rgba(63,157,138,0.55), rgba(63,157,138,0) 68%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -300,
            left: -220,
            width: 700,
            height: 700,
            borderRadius: 9999,
            background: 'radial-gradient(circle at 50% 50%, rgba(227,166,81,0.5), rgba(227,166,81,0) 68%)',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              backgroundColor: '#0B6B57',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#EAF2EF',
              fontSize: 26,
              fontWeight: 700,
            }}
          >
            H
          </div>
          <span style={{ fontSize: 30, fontWeight: 600 }}>The Hamsons</span>
          <span style={{ fontSize: 22, color: '#4A645F', marginLeft: 8 }}>Clinical data platform</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 940 }}>
          <span style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.04, letterSpacing: -2 }}>
            Ask the record a question. Get a count you can defend.
          </span>
          <span style={{ fontSize: 30, color: '#4A645F' }}>
            Governed counts from linked clinical records. Small cohorts are withheld.
          </span>
        </div>

        <div style={{ display: 'flex', fontSize: 21, letterSpacing: 3, color: '#4A645F' }}>
          METHOD V2.3 · ROUNDED TO THE NEAREST 5 · WITHHELD BELOW 10
        </div>
      </div>
    ),
    size,
  )
}
