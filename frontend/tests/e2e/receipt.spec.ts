import { expect, test, type Page } from '@playwright/test'

const receipt = (page: Page) => page.locator('.receipt')
const open = (page: Page) => receipt(page).locator('summary').click()
const ALL = '/explore?c=44054006&d=metformin&lab=4548-4:gt:5.7'

test('home and explore give receipts with their own counting rules', async ({ page }) => {
  await page.goto('/')
  await expect(receipt(page)).toContainText('18 or over on their first metformin date')
  await expect(page.getByTestId('receipt-result')).toHaveText(`${await page.getByTestId('result-count').innerText()} patients`)
  await page.goto(ALL)
  await expect(receipt(page)).toContainText('on any date')
  await expect(receipt(page)).toContainText('LOINC 4548-4, unit %')
  await expect(page.getByTestId('receipt-result')).toHaveText(`${await page.getByTestId('result-count').innerText()} patients`)
})

test('there is no receipt before a question', async ({ page }) => {
  await page.goto('/explore')
  await expect(page.locator('.result-panel')).toBeVisible()
  await expect(receipt(page)).toHaveCount(0)
})

test('the receipt changes when a filter is sent, not while it is typed', async ({ page }) => {
  await page.goto(ALL)
  await open(page)
  const before = await receipt(page).innerText()
  const value = page.getByRole('spinbutton')
  await value.fill('20')
  expect(await receipt(page).innerText()).toBe(before)

  await value.press('Enter')
  await expect(page.getByTestId('receipt-result')).toHaveText('Refused: fewer than 10 patients match')
  await expect(receipt(page)).toContainText('20 (LOINC 4548-4')

  await page.getByRole('button', { name: 'Remove the lab test' }).click()
  await expect(receipt(page)).not.toContainText('LOINC')
  await expect(receipt(page)).not.toContainText('Observations')
  await expect(page.getByTestId('receipt-result')).toHaveText(/^[\d,]+ patients$/)
})

test('the buttons work by keyboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => {
    window.print = () => document.documentElement.setAttribute('data-printed', 'yes')
  })
  await page.goto(ALL)
  await expect(page.getByRole('button', { name: 'Copy receipt' })).toBeHidden()
  await receipt(page).locator('summary').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Copy receipt' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Receipt copied.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Diagnosis: Diabetes (SNOMED 44054006)')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Print' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.locator('html')).toHaveAttribute('data-printed', 'yes')
})

for (const path of ['/', ALL]) {
  test(`${path} prints only the receipt, in black on white`, async ({ page }) => {
    await page.goto(path)
    await open(page)
    await page.emulateMedia({ media: 'print' })
    const printed = await page.evaluate(() => {
      const card = document.querySelector('.receipt') as HTMLElement
      const visible = [...document.body.querySelectorAll<HTMLElement>('*')].filter((el) => el.getClientRects().length)
      return {
        outside: visible.filter((el) => !card.contains(el) && !el.contains(card)).map((el) => el.className),
        colors: [...new Set(visible.filter((el) => card.contains(el)).map((el) => getComputedStyle(el).color))],
        backgrounds: [...new Set(visible.map((el) => getComputedStyle(el).backgroundColor))],
        top: card.getBoundingClientRect().top + window.scrollY,
      }
    })
    expect(printed).toEqual({ outside: [], colors: ['rgb(0, 0, 0)'], backgrounds: ['rgb(255, 255, 255)'], top: 0 })
    await expect(page.getByRole('button', { name: 'Print' })).toBeHidden()
  })
}

test('with the receipt closed, the page prints as usual', async ({ page }) => {
  await page.goto(ALL)
  await expect(page.getByRole('button', { name: 'Copy receipt' })).toBeHidden()
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByTestId('result-count')).toBeVisible()
})
