import { expect, test, type Page } from '@playwright/test'

async function mockAtlas(page: Page) {
  const calls: { operationName: string; variables: Record<string, unknown> }[] =
    []
  const items = ['First', 'Second'].map((label, index) => ({
    __typename: 'Content',
    id: 10 + index,
    position: index,
    metadata: {},
    entity: {
      __typename: 'Text',
      id: 30 + index,
      label,
      name: label,
      blurb: label,
      body: label,
      updatedAt: 'today',
      createdAt: '2026-01-01',
    },
  }))
  const collection = {
    __typename: 'Collection',
    id: 1,
    title: 'Examples',
    slug: 'examples',
    key: null,
    metadata: { year: 2022, note: 'old' },
    counts: { contents: items.length },
    within: [],
    updatedAt: 'today',
    contents: items,
  }
  const user = {
    __typename: 'User',
    id: 2,
    slug: 'demo',
    username: 'demo',
    email: 'demo@example.org',
    createdAt: 'yesterday',
    counts: { collections: 1 },
    collections: [collection],
  }
  await page.route('**/graphql', (route) => {
    const request = route.request().postDataJSON()
    calls.push(request)
    const index = Number(request.variables.id) - 10
    const content = items[index] && {
      ...items[index],
      collection,
      next: items[index + 1] ?? null,
      previous: items[index - 1] ?? null,
    }
    const me = {
      ...user,
      collection,
      content,
      presignedUploadUrls: ['/upload?signature=test'],
    }
    const data = {
      me,
      filtered:
        request.variables.query === 'missing' ? { ...me, collections: [] } : me,
      removeFromCollection: { collection },
      updateCollection: { collection },
      addToCollection: { collection, content: items[0] },
      updateEntity: {
        entity: { ...items[0].entity, body: request.variables.value },
      },
    }
    return route.fulfill({ json: { data } })
  })
  return (name: string) =>
    calls
      .filter((call) => call.operationName === name)
      .map((call) => call.variables)
}

test('mobile grid and removal confirmation', async ({ page }) => {
  const calls = await mockAtlas(page)
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/xs/examples')
  const files = page.getByLabel('Contents', { exact: true })
  await expect(files).toBeVisible()
  expect(
    await files.evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length
    )
  ).toBe(2)
  await page.getByLabel('Item actions').first().click()
  await page.getByText('remove text').click()
  expect(calls('RemoveFromCollectionMutation')).toHaveLength(0)
  await page.getByText('confirm', { exact: true }).click()
  await expect.poll(() => calls('CollectionContentsGridQuery')).toHaveLength(2)
  expect(calls('RemoveFromCollectionMutation')).toEqual([{ contentId: '10' }])
})

test('leaving an edited item saves the correct text and resets the editor', async ({
  page,
}) => {
  const calls = await mockAtlas(page)
  await page.goto('/x/10')
  const editor = page.getByLabel('Text', { exact: true })
  await editor.fill('updated')
  await page.getByLabel('Next', { exact: true }).click()
  await expect(editor).toHaveValue('Second')
  await expect
    .poll(() => calls('UpdateContentEntityTextMutation'))
    .toEqual([{ id: '30', value: 'updated', type: 'TEXT' }])
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/xs/examples')
})

test('metadata preserves numeric values and Cmd+Enter adds only once', async ({
  page,
}) => {
  const calls = await mockAtlas(page)
  await page.goto('/xs/examples')
  await page.getByLabel('Value 2').fill('new')
  await expect.poll(() => calls('CollectionSettingsMutation')).toHaveLength(1)
  expect(
    JSON.parse(String(calls('CollectionSettingsMutation')[0].metadata))
  ).toEqual({ year: 2022, note: 'new' })
  const input = page.getByLabel('Add to this collection')
  await input.fill('hello')
  await input.press('Meta+Enter')
  await expect(page).toHaveURL('/x/10')
  expect(calls('AddToCollectionMutation')).toEqual([
    { id: '1', value: 'hello' },
  ])
})

test('failed uploads can be retried and only successful PUTs add files', async ({
  page,
}) => {
  const calls = await mockAtlas(page)
  let success = false
  await page.route('**/upload?*', (route) =>
    route.fulfill({ status: success ? 200 : 500 })
  )
  await page.goto('/xs/examples')
  const file = {
    name: 'note.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('test'),
  }
  const input = page.locator('input[type=file]')
  await input.setInputFiles(file)
  await expect(page.getByText(/file upload failed/).first()).toBeVisible()
  expect(calls('AddToCollectionMutation')).toHaveLength(0)
  success = true
  await input.setInputFiles(file)
  await expect.poll(() => calls('AddToCollectionMutation')).toHaveLength(1)
  expect(calls('AddToCollectionMutation')[0].attachment).toMatchObject({
    fileName: 'note.txt',
    url: '/upload',
  })
})

test('command palette search navigates to a collection', async ({ page }) => {
  await mockAtlas(page)
  await page.goto('/xs')
  await expect(page.getByText('Examples')).toBeVisible()
  await page.keyboard.press('Meta+k')
  await page.getByPlaceholder('type a command, search...').fill('exam')
  const result = page.getByRole('dialog').getByText('Examples')
  await expect(result).toBeVisible()
  const input = page.getByPlaceholder('type a command, search...')
  await input.fill('missing')
  await expect(result).toHaveCount(0)
  await input.fill('exam')
  await result.click()
  await expect(page).toHaveURL('/xs/examples')
})

test('saved theme follows the account setting across reloads', async ({
  page,
}) => {
  await mockAtlas(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/account')
  await page.getByText('Dark', { exact: true }).click()
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await page.reload()
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(0, 0, 0)'
  )
  await page.getByText('System', { exact: true }).click()
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)'
  )
})
