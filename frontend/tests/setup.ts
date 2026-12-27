import { afterEach } from 'vitest'

// jest-dom touches DOM globals, so only load it for tests that run in jsdom.
if (typeof window !== 'undefined') {
  await import('@testing-library/jest-dom/vitest')
}

afterEach(async () => {
  if (typeof window !== 'undefined') {
    const { cleanup } = await import('@testing-library/react')
    cleanup()
  }
})
