import { expect, test } from '@playwright/test'

test.describe('Explore', () => {
  test('answers an empty question with a released count and two follow-ups', async ({ page }) => {
    await page.goto('/explore')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Build a question about the record' }),
    ).toBeVisible()

    const panel = page.locator('.result-panel')
    await expect(panel).toHaveAttribute('data-outcome', 'released')
    await expect(page.getByTestId('result-count')).toHaveText('2,481,930')
    await expect(panel.getByText('Everyone in the record.', { exact: true })).toBeVisible()

    await expect(page.getByTestId('follow-up-add-lab')).toBeVisible()
    await expect(page.getByTestId('follow-up-add-condition')).toBeVisible()
  })

  test('builds a question, keeps it in the URL and follows it up', async ({ page }) => {
    await page.goto('/explore')

    await page.getByRole('button', { name: 'Add a condition' }).click()
    await expect(page).toHaveURL(/c=type-2-diabetes/)
    await expect(page.locator('#condition-type-2-diabetes')).toBeVisible()

    await page.getByRole('button', { name: 'Add a drug' }).click()
    await expect(page).toHaveURL(/d=metformin/)
    await expect(page.getByTestId('filter-summary')).toHaveText('2 filters on the question.')

    const panel = page.locator('.result-panel')
    await expect(panel).toHaveAttribute('data-outcome', 'released')
    await expect(page.getByTestId('result-count')).toHaveText(/^\d{1,3}(,\d{3})+$/)

    await page.getByTestId('follow-up-add-lab').click()
    await expect(page).toHaveURL(/lab=hba1c/)
    await expect(page.getByLabel('HbA1c value in mmol/mol')).toHaveValue('58')
    await expect(page.getByTestId('filter-summary')).toHaveText('3 filters on the question.')
  })

  test('keeps the frost and explains a refusal, then releases the count when widened', async ({ page }) => {
    await page.goto('/explore?c=coeliac-disease&c=rheumatoid-arthritis&age=40-45')

    const panel = page.locator('.result-panel')
    await expect(panel).toHaveAttribute('data-outcome', 'refused')
    await expect(page.getByText('Count withheld', { exact: true })).toBeVisible()
    await expect(page.getByTestId('refusal')).toContainText('Fewer than 10 people match this question')
    await expect(page.getByTestId('result-count')).toHaveCount(0)

    await page.getByTestId('follow-up-widen-age').click()
    await expect(page).toHaveURL(/age=20-65/)
    await expect(page.locator('.result-panel')).toHaveAttribute('data-outcome', 'released')
    await expect(page.getByTestId('result-count')).toBeVisible()
  })

  test('removes a drug filter with the follow-up link', async ({ page }) => {
    await page.goto('/explore?c=type-2-diabetes&d=metformin&age=40-60')

    await expect(page.locator('.result-panel')).toHaveAttribute('data-outcome', 'released')
    await page.getByTestId('follow-up-remove-drug').click()

    await expect(page).toHaveURL(/c=type-2-diabetes/)
    await expect(page).not.toHaveURL(/d=metformin/)
    await expect(page.getByTestId('filter-summary')).toHaveText('2 filters on the question.')
  })
})

test.describe('Navigation', () => {
  test('moves between primary sections with the current one marked', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ask the record a question')
    await expect(page.locator('.result-panel')).toHaveAttribute('data-outcome', 'released')

    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Quality' }).click()
    await expect(page).toHaveURL(/\/quality$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'What the record holds, and how current it is',
    )
    await expect(
      page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Quality' }),
    ).toHaveAttribute('aria-current', 'page')

    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Method' }).click()
    await expect(page).toHaveURL(/\/method$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'How a count is produced, and when it is withheld',
    )
  })
})

test.describe('Reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('shows the final result at once without the reveal', async ({ page }) => {
    await page.goto('/explore?c=type-2-diabetes&d=metformin&age=40-60')

    await expect(page.getByTestId('result-count')).toHaveText('30,210')
    const styles = await page.getByTestId('result-count').evaluate((element) => {
      const panel = element.closest('.result-panel')
      return {
        opacity: getComputedStyle(element).opacity,
        panelFilter: panel ? getComputedStyle(panel).filter : null,
        panelAnimation: panel ? getComputedStyle(panel).animationName : null,
      }
    })
    expect(styles.opacity).toBe('1')
    expect(styles.panelFilter).toBe('none')
    expect(styles.panelAnimation).toBe('none')
  })
})

test.describe('Narrow viewport', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  for (const path of ['/', '/explore', '/quality', '/method']) {
    test(`${path} does not overflow horizontally`, async ({ page }) => {
      await page.goto(path)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    })
  }
})
