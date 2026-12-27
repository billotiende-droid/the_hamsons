import { expect, test } from '@playwright/test'

// These run against the real backend. They work with the full dataset and with the invented sample.
const COUNT = /^\d{1,3}(,\d{3})*$/

test('home shows the answer to the research question', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.result-panel')).toContainText('at least one HbA1c above 5.7% after their first metformin')
  await expect(page.getByTestId('result-count')).toHaveText(COUNT)
  await page.getByTestId('follow-up-explore-research').click()
  await expect(page).toHaveURL('/explore?c=44054006&d=metformin&lab=4548-4:gt:5.7')
  await expect(page.getByTestId('result-count')).toHaveText(COUNT)
})

test('builds a question step by step and keeps it in the URL', async ({ page }) => {
  await page.goto('/explore')
  await expect(page.locator('.result-panel')).toHaveAttribute('data-outcome', 'waiting')

  await page.getByRole('button', { name: 'Add a diagnosis' }).click()
  await expect(page).toHaveURL(/c=44054006$/)
  const all = Number((await page.getByTestId('result-count').innerText()).replaceAll(',', ''))

  await page.getByRole('button', { name: 'Add a drug' }).click()
  await expect(page).toHaveURL(/d=metformin$/)
  await expect(page.locator('.result-panel')).toContainText('prescribed metformin')
  const onDrug = Number((await page.getByTestId('result-count').innerText()).replaceAll(',', ''))
  expect(onDrug).toBeLessThanOrEqual(all)

  await page.reload()
  await expect(page.locator('#drug')).toHaveValue('metformin')
})

test('a typed value is applied, and a tiny group is withheld', async ({ page }) => {
  await page.goto('/explore?lab=4548-4:gt:5.7')
  await expect(page.getByTestId('result-count')).toHaveText(COUNT)

  const value = page.getByRole('spinbutton')
  await value.fill('20')
  await value.press('Enter')

  await expect(page).toHaveURL(/lab=4548-4:gt:20$/)
  await expect(page.getByTestId('refusal')).toContainText('Fewer than 10 patients match.')
  await expect(page.getByTestId('result-count')).toHaveCount(0)
  await page.getByTestId('follow-up-start-over').click()
  await expect(page).toHaveURL('/explore')
})

test('an example link updates the value box', async ({ page }) => {
  await page.goto('/explore?lab=4548-4:gt:5.7')
  await page.getByRole('link', { name: /HbA1c above 20%/ }).click()
  await expect(page.getByRole('spinbutton')).toHaveValue('20')
})

test('an old link still opens', async ({ page }) => {
  await page.goto('/explore?c=type-2-diabetes&d=metformin&age=40-60&sex=female')
  await expect(page).not.toHaveTitle(/error/i)
  await expect(page.getByTestId('filter-summary')).toHaveText('1 filter on the question.')
})

test('quality shows all four files and the bad-input tests', async ({ page }) => {
  await page.goto('/quality')
  for (const name of ['Patients', 'Conditions', 'Medications', 'Observations']) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  }
  await expect(page.getByText('Repeated row').first()).toBeVisible()
  await expect(page.getByText('Query with a patient_id field')).toBeVisible()
})

test('the browser never calls the backend itself', async ({ page, baseURL }) => {
  const elsewhere: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL ?? '')) elsewhere.push(request.url())
  })
  await page.goto('/explore?c=44054006')
  await page.getByRole('button', { name: 'Add a drug' }).click()
  await expect(page).toHaveURL(/d=metformin/)
  expect(elsewhere.filter((url) => url.startsWith('http') && url.includes('/api/v1'))).toEqual([])
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('shows the result at once', async ({ page }) => {
    await page.goto('/explore?c=44054006')
    const animation = await page.locator('.result-panel').evaluate((panel) => getComputedStyle(panel).animationName)
    expect(animation).toBe('none')
  })
})

test.describe('narrow screen', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  for (const path of ['/', '/explore', '/explore?c=44054006&d=metformin&lab=4548-4:gt:5.7', '/quality', '/method']) {
    test(`${path} does not scroll sideways`, async ({ page }) => {
      await page.goto(path)
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(extra).toBeLessThanOrEqual(1)
    })
  }
})
