import { type BrowserContext, type Cookie, expect, type Page, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const photo = fileURLToPath(new URL('../public/icon-512.png', import.meta.url))
const admin = { name: 'Sam', email: 'sam@example.com', password: 'correct horse battery' }
/** Click a main-nav tab and wait for its page, so locators don't match the old one. */
async function tab(page: Page, name: string, heading = name) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
}

/** Open a place from a list and wait for its page. */
async function open(page: Page, name: string) {
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(`^${name}`) })
    .click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

test.describe.configure({ mode: 'serial' })

// Better Auth rate-limits sign-ins, so tests reuse the first session's cookie.
let session: Cookie[] = []

async function useSession(context: BrowserContext) {
  await context.addCookies(session)
}

async function home(page: Page) {
  await useSession(page.context())
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: /^Hi,/ })).toBeVisible()
}

test('first run creates the admin account', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/setup$/)
  await page.getByLabel('Your name').fill(admin.name)
  await page.getByLabel('Email').fill(admin.email)
  await page.getByLabel('Password', { exact: true }).fill(admin.password)
  await page.getByLabel('Confirm password').fill(admin.password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: `Hi, ${admin.name}` })).toBeVisible()
  session = await page.context().cookies()
})

/** A real sign-in through the login form (opening `path` first). */
async function signIn(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/login\?redirect=/)
  await page.getByLabel('Email').fill(admin.email)
  await page.getByLabel('Password').fill(admin.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('nested places, items, quantities, tags and photos', async ({ page }) => {
  await home(page)
  await tab(page, 'Places')
  await page.getByRole('link', { name: 'Add your first place' }).click()
  await page.getByLabel('Name').fill('Garage')
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('heading', { name: 'Garage' })).toBeVisible()

  for (const name of ['Shelf 2', 'Red bin']) {
    await page.getByRole('link', { name: 'Add place inside' }).click()
    await page.getByLabel('Name').fill(name)
    await page.getByRole('button', { name: 'Create' }).click()
    await expect(page.getByRole('heading', { name })).toBeVisible()
  }
  const crumbs = page.getByRole('navigation', { name: 'Location' })
  await expect(crumbs).toContainText('Garage')
  await expect(crumbs).toContainText('Shelf 2')

  await page.getByRole('link', { name: 'Add item' }).click()
  await page.getByLabel('Name').fill('AA batteries')
  await page.getByLabel('Quantity').fill('5')
  await page.getByLabel('Unit').fill('pcs')
  await page.getByLabel('Low stock at').fill('4')
  await page.getByRole('button', { name: 'Add item' }).click()
  await expect(page.getByRole('heading', { name: 'AA batteries' })).toBeVisible()

  // Optimistic quantity change; must not disturb other fields (location).
  await page.getByRole('button', { name: 'Remove one AA batteries' }).click()
  await expect(page.getByText('4 pcs').first()).toBeVisible()
  await expect(page.getByText('Low stock')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('navigation', { name: 'Location' })).toContainText('Red bin')
  await expect(page.getByText('4 pcs').first()).toBeVisible()

  await page.getByLabel('New tag name').fill('Electronics')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Electronics', pressed: true })).toBeVisible()

  await page.locator('input[type=file]').setInputFiles(photo)
  await expect(page.getByRole('button', { name: 'View photo 1' })).toBeVisible()
})

test('a scanned location label opens that place after signing in', async ({ page, baseURL }) => {
  await home(page)
  await tab(page, 'Places')
  await open(page, 'Garage')
  await open(page, 'Shelf 2')
  await open(page, 'Red bin')
  const binUrl = page.url()

  // The label's QR code encodes exactly this page's URL.
  await page.getByRole('button', { name: 'Show QR code' }).click()
  await expect(page.getByRole('dialog')).toContainText(binUrl)
  expect(binUrl.startsWith(`${baseURL}/l/`)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  // A phone camera opens the URL in a fresh browser with no session.
  const phone = await page.context().browser()!.newContext()
  const scanned = await phone.newPage()
  await signIn(scanned, binUrl)
  await expect(scanned.getByRole('heading', { name: 'Red bin' })).toBeVisible()
  await expect(scanned.getByRole('link', { name: /AA batteries/ })).toBeVisible()
  await phone.close()

  // The shelf's page lists the bin.
  await tab(page, 'Places')
  await open(page, 'Garage')
  await open(page, 'Shelf 2')
  await expect(page.getByRole('main').getByRole('link', { name: /^Red bin/ })).toBeVisible()
})

test('changes made elsewhere appear live', async ({ page, browser }) => {
  await home(page)
  await tab(page, 'Items')
  await expect(page.getByText('1 item', { exact: true })).toBeVisible()

  const other = await browser.newContext()
  await useSession(other)
  const second = await other.newPage()
  await second.goto('/items/new')
  await second.getByLabel('Name').fill('Duct tape')
  await second.getByRole('button', { name: 'Add item' }).click()
  await expect(second.getByRole('heading', { name: 'Duct tape' })).toBeVisible()
  await other.close()

  await expect(page.getByText('2 items', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /Duct tape/ })).toBeVisible()
})

test('labels page prints a QR code per selected place and item', async ({ page }) => {
  await home(page)
  await tab(page, 'Places')
  await open(page, 'Garage')
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name: 'Print labels for everything inside' }).click()
  await expect(page.getByRole('heading', { name: 'Print labels' })).toBeVisible()
  for (const name of ['Garage', 'Shelf 2', 'Red bin', 'AA batteries']) {
    await expect(page.getByRole('img', { name: `QR code for ${name}` })).toBeVisible()
  }
})

test('an unknown barcode offers to create an item with it', async ({ page }) => {
  await home(page)
  await tab(page, 'Scan')
  await page.getByLabel('Barcode').fill('4006381333931')
  await page.getByRole('button', { name: 'Look up' }).click()
  await page.getByRole('link', { name: 'Add as new item' }).click()
  await expect(page.getByLabel('Barcode')).toHaveValue('4006381333931')
})
