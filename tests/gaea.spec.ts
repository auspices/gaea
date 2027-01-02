import { execFileSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'

async function mockAtlas(page: Page, total = 2, rowCount = 1) {
  const calls: { operationName: string; variables: Record<string, unknown> }[] =
    []
  const items = Array.from(
    { length: total },
    (_, index) => ['First', 'Second'][index] ?? 'Item ' + index
  ).map((label, index) => ({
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
    name: 'Examples',
    label: 'Examples',
    slug: 'examples',
    key: null,
    metadata: { year: 2022, note: 'old' },
    counts: { contents: items.length },
    within: [],
    preview: items.slice(0, 4),
    updatedAt: 'today',
  }
  const user = {
    __typename: 'User',
    id: 2,
    slug: 'demo',
    username: 'demo',
    email: 'demo@example.org',
    createdAt: 'yesterday',
    counts: { collections: rowCount, contents: total },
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
    const { page: current = 1, per = 24 } = request.variables
    const offset = (current - 1) * per
    const contents = items.slice(offset, offset + per)
    const collections =
      rowCount === 1
        ? [collection]
        : Array.from({ length: Math.min(per, rowCount - offset) }, (_, i) => ({
            ...collection,
            id: i + offset + 1,
            title: 'Collection ' + (i + offset),
            name: 'Collection ' + (i + offset),
            label: 'Collection ' + (i + offset),
            slug: 'collection-' + (i + offset),
          }))
    const me = {
      ...user,
      collection: { ...collection, contents },
      collections,
      contents,
      content,
      presignedUploadUrls: ['/upload?signature=test'],
    }
    if (request.operationName === 'RemoveFromCollectionMutation') {
      items.splice(
        items.findIndex(
          (item) => String(item.id) === request.variables.contentId
        ),
        1
      )
      collection.counts.contents = items.length
    }
    const { id, counts } = me
    if (request.operationName === 'SelectedContentsQuery') {
      return route.fulfill({
        json: { data: { me: { id, collection: me.collection } } },
      })
    }
    if (request.operationName === 'SelectedCollectionsQuery') {
      return route.fulfill({
        json: { data: { me: { id, counts, collections } } },
      })
    }
    if (request.operationName === 'SelectedHomeQuery') {
      return route.fulfill({ json: { data: { me: { id, counts, contents } } } })
    }
    const data = {
      me,
      repositionCollectionContent: { collection },
      addEntityToCollection: { collection, content: items[0] },
      addEntityFromContentToCollection: { collection, content: items[0] },
      filtered:
        request.variables.query === 'missing' ? { ...me, collections: [] } : me,
      removeFromCollection: {
        collection: { id: collection.id, __typename: collection.__typename },
      },
      publishCollection: {
        collection: {
          __typename: 'Collection',
          id: 1,
          key: request.variables.regenerate ? 'second-key' : 'first-key',
        },
      },
      unpublishCollection: {
        collection: { __typename: 'Collection', id: 1, key: null },
      },
      updateCollection: { collection },
      addToCollection: { collection, content: items[0] },
      updateEntity: {
        entity: { ...items[0]?.entity, body: request.variables.value },
      },
    }
    return route.fulfill({ json: { data } })
  })
  return (name: string) =>
    calls
      .filter((call) => call.operationName === name)
      .map((call) => call.variables)
}

test('login errors keep the action beside the message and preserve the return URL', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.route('**/graphql', (route) =>
    route.fulfill({
      json: {
        errors: [
          {
            message: 'login to continue',
            extensions: { code: 'UNAUTHORIZED' },
          },
        ],
      },
    })
  )
  await page.goto('/xs/examples?index=7')
  const message = page.getByRole('alert')
  const login = page.getByRole('link', { name: 'login' })
  await expect(message).toHaveText('log in to continue')
  await expect(message).toHaveCSS(
    'border-color',
    await message.evaluate((node) => getComputedStyle(node).color)
  )
  await expect(login).toHaveAttribute(
    'href',
    '/login?redirectTo=%2Fxs%2Fexamples%3Findex%3D7'
  )
  expect((await login.boundingBox())!.y).toEqual(
    (await message.boundingBox())!.y
  )
  await expect(page.locator('pre')).toHaveCount(0)
  await login.click()
  await expect(page.getByLabel('username')).toBeVisible()
})

test('long errors wrap without pushing the home action off a narrow screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.route('**/graphql', (route) =>
    route.fulfill({ json: { errors: [{ message: 'x'.repeat(160) }] } })
  )
  await page.goto('/xs')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('link', { name: 'go home' })).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  )
})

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
  const preview = page.locator('.text-preview').first()
  await expect(preview).toHaveCSS('mask-image', 'none')
  await expect(preview.locator('span')).toHaveCSS(
    'mask-image',
    /linear-gradient/
  )
  await page.getByLabel('Item actions').first().click()
  await page.getByText('remove text').click()
  expect(calls('RemoveFromCollectionMutation')).toHaveLength(0)
  await page.getByText('confirm', { exact: true }).click()
  await expect.poll(() => calls('CollectionContentsGridQuery')).toHaveLength(2)
  expect(calls('RemoveFromCollectionMutation')).toEqual([{ contentId: '10' }])
  await expect(page.locator('.iris-file-name')).toHaveText(['Second'])
})

// Hold the next matching response open so even a fast machine sees the pending state.
async function holdQuery(page: Page, operation: string) {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/graphql', async (route) => {
    if (route.request().postDataJSON().operationName === operation) await gate
    await route.fallback()
  })
  return release
}

test('slow item navigation clears the content immediately and keeps the header mounted', async ({
  page,
}) => {
  const calls = await mockAtlas(page, 4)
  await page.goto('/x/10')
  const editor = page.getByLabel('Text', { exact: true })
  await editor.fill('first draft')
  const header = await page.locator('.detail-nav').elementHandle()
  const release = await holdQuery(page, 'ContentPageQuery')
  await page.getByLabel('Next', { exact: true }).click()
  await page.waitForURL('/x/11')
  const length = await page.evaluate(() => history.length)
  await page.keyboard.press('ArrowRight')
  await page.getByLabel('Next', { exact: true }).click()
  expect(await page.evaluate(() => history.length)).toEqual(length)
  await expect(page.locator('.detail')).toBeEmpty({ timeout: 1000 })
  await expect(
    page.getByRole('button', { name: 'first draft', exact: true })
  ).toBeVisible()
  release()
  await expect(editor).toHaveValue('Second')
  expect(await header!.evaluate((node) => node.isConnected)).toBe(true)
  await expect
    .poll(() => calls('UpdateContentEntityTextMutation'))
    .toEqual([{ id: '30', value: 'first draft', type: 'TEXT' }])
  const releaseKey = await holdQuery(page, 'ContentPageQuery')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.detail')).toBeEmpty({ timeout: 1000 })
  await expect(page.locator('.detail-nav')).toBeVisible()
  releaseKey()
  await expect(editor).toHaveValue('Item 2')
  await page.keyboard.press('ArrowLeft')
  await expect(editor).toHaveValue('Second')
})

test('slow navigation between collections, grids and items leaves the current view visible', async ({
  page,
}) => {
  await mockAtlas(page)
  await page.goto('/xs')
  const collection = page.locator('.iris-file').first()
  await expect(collection).toBeVisible()
  const openCollection = await holdQuery(page, 'CollectionPageQuery')
  await collection.dblclick()
  await page.waitForURL('/xs/examples')
  await expect(page.getByLabel('Collections', { exact: true })).toBeVisible({
    timeout: 1000,
  })
  openCollection()
  const grid = page.getByLabel('Contents', { exact: true })
  await expect(grid).toBeVisible()
  const openItem = await holdQuery(page, 'ContentPageQuery')
  await grid.locator('.iris-file').first().dblclick()
  await page.waitForURL('/x/10')
  await expect(grid).toBeVisible({ timeout: 1000 })
  openItem()
  const editor = page.getByLabel('Text', { exact: true })
  await expect(editor).toHaveValue('First')
  const returnToGrid = await holdQuery(page, 'CollectionPageQuery')
  await page.goBack()
  await page.waitForURL('/xs/examples')
  await expect(editor).toHaveValue('First', { timeout: 1000 })
  returnToGrid()
  await expect(grid).toBeVisible()
})

test('photo navigation clears the old photo and requests each rendition once', async ({
  page,
}) => {
  const url = (name: string) => 'https://images.example.org/' + name + '.svg'
  await page.route('**/graphql', (route) => {
    const id = Number(route.request().postDataJSON().variables.id)
    const name = 'Photo ' + id
    const entity = {
      __typename: 'Image',
      id: id + 20,
      title: name,
      name,
      url: url(name),
      width: 100,
      height: 100,
      placeholder: { urls: { src: url('preview' + id) } },
      resized: {
        width: 100,
        height: 100,
        urls: { _1x: url('full' + id), _2x: url('retina' + id) },
      },
    }
    const content = {
      __typename: 'Content',
      id,
      position: id - 10,
      entity,
      metadata: {},
      previous: null,
      next: { id: id + 1, __typename: 'Content' },
      collection: {
        id: 1,
        slug: 'examples',
        title: 'Examples',
        __typename: 'Collection',
      },
    }
    return route.fulfill({
      json: {
        data: {
          me: {
            id: 2,
            username: 'demo',
            slug: 'demo',
            __typename: 'User',
            content,
          },
        },
      },
    })
  })
  let preview!: () => void, full!: () => void
  const waitPreview = new Promise<void>((resolve) => {
    preview = resolve
  })
  const waitFull = new Promise<void>((resolve) => {
    full = resolve
  })
  const requests: string[] = []
  await page.route('https://images.example.org/**', async (route) => {
    const src = route.request().url()
    requests.push(src)
    if (src === url('preview11')) await waitPreview
    if (src === url('full11')) await waitFull
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100"/></svg>',
    })
  })
  await page.goto('/x/10')
  const first = page.getByAltText('Photo 10')
  await expect(first).toHaveJSProperty('naturalWidth', 100)
  const loading = page.waitForRequest(url('preview11'))
  await page.getByLabel('Next', { exact: true }).click()
  await loading
  await expect(first).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Photo 11' })).toBeVisible()
  preview()
  await expect(page.locator('.detail .iris-preview')).toHaveJSProperty(
    'naturalWidth',
    100
  )
  full()
  await expect(page.getByAltText('Photo 11')).toHaveJSProperty(
    'naturalWidth',
    100
  )
  await expect(page.locator('.detail .iris-preview')).toHaveCount(0)
  expect(requests.filter((src) => src.endsWith('11.svg')).sort()).toEqual([
    url('full11'),
    url('preview11'),
  ])
})

test('top bars give extra width to the collection input and the item title', async ({
  page,
}) => {
  await mockAtlas(page)
  for (const [path, selector] of [
    ['/xs/examples', 'input[aria-label="Add to this collection"]'],
    ['/x/10', '.detail-nav .menu-trigger'],
  ]) {
    await page.setViewportSize({ width: 1100, height: 700 })
    await page.goto(path)
    const primary = page.locator(selector)
    await expect(primary).toBeVisible()
    const crumbs = page.locator('.breadcrumbs')
    const left = (await crumbs.boundingBox())!
    const initial = (await primary.boundingBox())!
    await page.setViewportSize({ width: 1510, height: 700 })
    expect((await crumbs.boundingBox())!.width).toBeCloseTo(left.width, 0)
    expect((await primary.boundingBox())!.width).toBeCloseTo(
      initial.width + 410,
      0
    )
    await page.setViewportSize({ width: 375, height: 660 })
    expect((await primary.boundingBox())!.y).toBeGreaterThan(
      (await crumbs.boundingBox())!.y
    )
  }
})

test('show page joins bordered content to the fields and fits tall photos below them', async ({
  page,
}) => {
  const url = 'https://images.example.org/tall.svg'
  const entries = [
    {
      __typename: 'Text',
      body: 'The complete first line of a longer note\n' + 'Line\n'.repeat(500),
      updatedAt: 'today',
      createdAt: '2026-01-01',
    },
    { __typename: 'Link', url: 'https://example.org/' + 'a'.repeat(300) },
    {
      __typename: 'Attachment',
      url,
      name: 'notes.pdf',
      fileSize: '12 KB',
      contentType: 'application/pdf',
    },
    {
      __typename: 'Image',
      title: 'Tall',
      width: 450,
      height: 900,
      url,
      placeholder: { urls: { src: url } },
      resized: { width: 450, height: 900, urls: { _1x: url, _2x: url } },
    },
  ]
  await page.route(url, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="450" height="900"/>',
    })
  )
  await page.route('**/graphql', (route) => {
    const id = Number(route.request().postDataJSON().variables.id)
    const content = {
      __typename: 'Content',
      id,
      position: id - 1,
      metadata: {},
      previous: null,
      next: null,
      collection: {
        __typename: 'Collection',
        id: 1,
        title: 'Examples',
        slug: 'examples',
      },
      entity: { id, name: 'Example', ...entries[id - 1] },
    }
    return route.fulfill({
      json: {
        data: {
          me: {
            __typename: 'User',
            id: 2,
            slug: 'demo',
            username: 'demo',
            content,
          },
        },
      },
    })
  })
  for (const [index, item] of entries.entries()) {
    await page.goto('/x/' + (index + 1))
    const detail = page.locator('.detail')
    await expect(detail).toHaveAttribute('data-kind', item.__typename)
    if (item.__typename === 'Text')
      await expect(page.locator('.detail-nav .menu-trigger')).toHaveText(
        'The complete first line of a longer note'
      )
    for (const [width, height] of [
      [1510, 824],
      [375, 660],
      [740, 320],
    ]) {
      await page.setViewportSize({ width, height })
      const fields = (await page.locator('.detail-fields').boundingBox())!
      if (item.__typename === 'Image') {
        const photo = (await page.getByAltText('Tall').boundingBox())!
        expect(photo.width * 2).toBeCloseTo(photo.height, 0)
        expect(photo.y).toBeGreaterThan(fields.y + fields.height)
        expect(photo.y + photo.height).toBeLessThanOrEqual(height)
      } else {
        const panel = (await detail.locator('> *').boundingBox())!
        expect(panel.y).toBeCloseTo(fields.y + fields.height - 1, 0)
        expect(panel.height).toBeGreaterThan(100)
      }
      expect(
        await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.scrollHeight,
        ])
      ).toEqual([width, height])
    }
  }
})

test('item header keeps shuffle and both arrows beside the title', async ({
  page,
}) => {
  const calls = await mockAtlas(page)
  await page.goto('/x/10')
  const random = page.getByRole('button', { name: 'random' })
  const previous = page.getByLabel('Previous', { exact: true })
  const next = page.getByLabel('Next', { exact: true })
  await expect(random.locator('svg')).toBeVisible()
  await expect(previous).toBeDisabled()
  for (const width of [1100, 320]) {
    await page.setViewportSize({ width, height: 720 })
    const title = page.getByRole('button', { name: 'First', exact: true })
    const row = await Promise.all(
      [title, random, previous, next].map((control) => control.boundingBox())
    )
    for (const [i, rect] of row.entries()) {
      expect(rect!.y).toBeCloseTo(row[0]!.y, 0)
      if (i) expect(rect!.x).toBeGreaterThan(row[i - 1]!.x)
    }
    expect(row[3]!.x + row[3]!.width).toBeLessThanOrEqual(width)
  }
  await next.click()
  await expect(next).toBeDisabled()
  await previous.click()
  await expect(previous).toBeDisabled()
  await next.click()
  await expect(next).toBeDisabled()
  await random.click()
  await expect(page).toHaveURL('/x/10')
  expect(calls('SampleCollectionContentQuery')).toEqual([{ id: 'examples' }])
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
  await expect(page.locator('.iris-file-name')).toHaveText('Examples')
  await page.keyboard.press('Meta+k')
  const input = page.getByPlaceholder('type a command, search...')
  await expect(input).toBeFocused()
  const dialog = page.getByRole('dialog', { name: 'Commands' })
  const top = (await dialog.boundingBox())!.y
  expect(top).toBeCloseTo(page.viewportSize()!.height / 4, 0)
  expect((await input.boundingBox())!.y).toEqual(top)
  await input.fill('exam')
  const result = page.getByRole('dialog').getByText('Examples')
  await expect(result).toBeVisible()
  expect((await input.boundingBox())!.y).toEqual(top)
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
  await expect(page.getByText('username', { exact: true })).toBeVisible()
  expect((await page.locator('dt').first().boundingBox())?.height).toBeLessThan(
    65
  )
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

test('a deep jump skips intermediate pages and retains the anchor on resize and Back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 770 })
  const calls = await mockAtlas(page, 10000)
  const pages = () =>
    calls('CollectionContentsGridQuery').map((call) => call.page)
  await page.goto('/xs/examples')
  const names = page.locator('.iris-file-name')
  await expect(names.first()).toHaveText('First')
  const tiles = page.locator('.iris-file')
  await tiles.first().press('ArrowRight')
  await expect(tiles.nth(1)).toBeFocused()
  await tiles.nth(1).press('Space')
  await expect(tiles.nth(1)).toHaveAttribute('aria-pressed', 'true')
  expect(pages()).toEqual([1])
  // Target a row in the grid regardless of the surrounding header and footer.
  const target = await page.locator('.iris-files').evaluate((grid) => {
    const style = getComputedStyle(grid)
    const columns = style.gridTemplateColumns.split(' ').length
    const stride =
      grid.firstElementChild!.getBoundingClientRect().height +
      parseFloat(style.rowGap)
    return (
      scrollY +
      grid.getBoundingClientRect().top +
      Math.floor(7500 / columns) * stride +
      1
    )
  })
  await page.evaluate((y) => scrollTo(0, y), target)
  await expect(names.first()).toHaveText('Item 7500')
  expect(pages()).toEqual([1, 626])
  expect(await page.locator('.grid-tile').count()).toBeLessThan(20)
  await page.evaluate(() => scrollTo(0, 0))
  await expect(names.first()).toHaveText('First')
  await expect(tiles.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate((y) => scrollTo(0, y), target)
  await expect(names.first()).toHaveText('Item 7500')
  expect(pages()).toEqual([1, 626])
  await names.nth(4).dblclick()
  await expect(page.getByLabel('Text', { exact: true })).toHaveValue(
    'Item 7504'
  )
  await page.goBack()
  await expect(names.first()).toHaveText('Item 7500')
  await page.setViewportSize({ width: 390, height: 780 })
  await expect(
    page.getByText('Item 7500', { exact: true }).last()
  ).toBeInViewport()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(names.last()).toHaveText('Item 9999')
})

test('legacy collection URLs start at the right item without loading page one', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 770 })
  const calls = await mockAtlas(page, 1000)
  await page.goto('/xs/examples?page=41&per=12')
  await expect(page.locator('.iris-file-name').first()).toHaveText('Item 480')
  expect(calls('CollectionContentsGridQuery').map((call) => call.page)).toEqual(
    [41]
  )
})

test('collection preview rows keep the same gap as columns', async ({
  page,
}) => {
  await mockAtlas(page, 4)
  await page.goto('/xs')
  const blocks = page.locator('.collection-preview .miniatures > span')
  await expect(blocks).toHaveCount(4)
  for (const width of [912, 375, 320]) {
    await page.setViewportSize({ width, height: 700 })
    const [first, second, third] = await blocks.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().toJSON())
    )
    const gap = second.left - first.right
    expect(gap).toBeGreaterThan(0)
    expect(third.top - first.bottom).toBeCloseTo(gap, 1)
    expect(first.width).toBeCloseTo(first.height, 1)
  }
})

test('the collection grid loads only visible pages and supports keyboard navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 770 })
  const calls = await mockAtlas(page, 4, 1008)
  await page.goto('/xs')
  await expect(
    page
      .locator('.iris-file-caption')
      .getByText('Collection 0', { exact: true })
  ).toBeVisible()
  await expect(
    page
      .locator('.iris-file')
      .first()
      .locator('.collection-preview .miniatures > span')
  ).toHaveCount(4)
  const pages = () => calls('CollectionTilesQuery').map((call) => call.page)
  expect(pages()).toEqual([1])
  const first = page.locator('.iris-file').first()
  await first.click()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(
    page
      .locator('.iris-file-caption')
      .getByText('Collection 1007', { exact: true })
  ).toBeVisible()
  expect(pages()).toEqual([1, 84])
  await page.evaluate(() => scrollTo(0, 0))
  await expect(
    page
      .locator('.iris-file-caption')
      .getByText('Collection 0', { exact: true })
  ).toBeVisible()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await first.press('Space')
  await expect(first).toHaveAttribute('aria-pressed', 'false')
  const input = page.getByLabel('Find or create collection')
  await input.press('ArrowDown')
  await input.press('ArrowDown')
  await input.press('Enter')
  await expect(page).toHaveURL('/xs/collection-1')
})

test('removing a tile invalidates cached pages without refetching hidden ones', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 770 })
  const calls = await mockAtlas(page, 120)
  const names = page.locator('.iris-file-name')
  await page.goto('/xs/examples')
  await expect(names.first()).toHaveText('First')
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(names.last()).toHaveText('Item 119')
  await page.evaluate(() => scrollTo(0, 0))
  await expect(names.first()).toHaveText('First')
  await page.getByLabel('Item actions').first().click()
  await page.getByText('remove text').click()
  await page.getByText('confirm', { exact: true }).click()
  await expect(names.first()).toHaveText('Second')
  const pages = () =>
    calls('CollectionContentsGridQuery').map((call) => call.page)
  expect(pages()).toEqual([1, 10, 1])
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(names.last()).toHaveText('Item 119')
  expect(pages()).toEqual([1, 10, 1, 10])
})

test('publishing, rotating the key and unpublishing update the visible endpoint', async ({
  page,
}) => {
  const calls = await mockAtlas(page)
  await page.goto('/xs/examples/settings')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  const endpoint = page.getByLabel('GraphQL endpoint')
  await button('publish').click()
  await expect(endpoint).toHaveValue(/first-key$/)
  await button('regenerate key').click()
  await expect(button('confirm')).toBeVisible()
  expect(calls('PublishCollectionMutation')).toHaveLength(1)
  await button('confirm').click()
  await expect(endpoint).toHaveValue(/second-key$/)
  await expect(page.getByRole('link', { name: /glyph/ })).toHaveAttribute(
    'href',
    /second-key$/
  )
  expect(calls('PublishCollectionMutation')).toEqual([
    { id: '1', regenerate: false },
    { id: '1', regenerate: true },
  ])
  await button('unpublish').click()
  await expect(button('confirm')).toBeVisible()
  expect(calls('UnpublishCollectionMutation')).toHaveLength(0)
  await button('confirm').click()
  await expect(endpoint).toHaveCount(0)
  await expect(button('publish')).toBeVisible()
  expect(calls('UnpublishCollectionMutation')).toEqual([{ id: '1' }])
})

test('mobile collection tiles select on click, open on double-click and restore on Back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 })
  await mockAtlas(page, 4, 96)
  await page.goto('/xs')
  const grid = page.getByRole('group', { name: 'Collections' })
  await expect(grid).toBeVisible()
  expect(
    await grid.evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length
    )
  ).toBe(2)
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  const tile = grid.locator('.iris-file').filter({
    has: page.locator('.iris-file-name', { hasText: 'Collection 95' }),
  })
  await tile.click()
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL('/xs')
  await tile.dblclick()
  await expect(page).toHaveURL('/xs/collection-95')
  await page.goBack()
  await expect(tile).toBeInViewport()
})

test('random loads a sample after the collection menu closes', async ({
  page,
}) => {
  const calls = await mockAtlas(page)
  await page.goto('/xs/examples')
  await expect(page.getByRole('button', { name: 'Examples' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'random' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Examples' }).click()
  const random = page.getByRole('menuitem', { name: 'random' })
  await expect(random).toBeVisible()
  expect(calls('SampleCollectionContentQuery')).toHaveLength(0)
  await random.click()
  await expect(page).toHaveURL('/x/10')
  expect(calls('SampleCollectionContentQuery')).toEqual([{ id: 'examples' }])
  await expect(page.getByRole('button', { name: 'random' })).toBeVisible()
})

test('login can reveal and hide the entered password without submitting', async ({
  page,
}) => {
  const calls = await mockAtlas(page)
  await page.goto('/login')
  await page.getByLabel('username').fill('demo')
  const password = page.locator('input[name=password]')
  await expect(password).toHaveAttribute('type', 'password')
  await password.fill('example only')
  await page.getByText('Show', { exact: true }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await page.getByText('Hide', { exact: true }).click()
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveValue('example only')
  expect(calls('LoginPageMutation')).toHaveLength(0)
})

for (const path of ['/xs', '/xs/examples']) {
  test(
    'file skeleton reserves the preview and label on ' + path,
    async ({ page }) => {
      await mockAtlas(page, 8, 8)
      let release!: () => void
      const hold = new Promise<void>((resolve) => {
        release = resolve
      })
      await page.route('**/graphql', async (route) => {
        const name = route.request().postDataJSON().operationName
        if (
          ['CollectionTilesQuery', 'CollectionContentsGridQuery'].includes(name)
        )
          await hold
        await route.fallback()
      })
      await page.goto(path)
      const skeleton = page.locator('.tile-placeholder').first()
      const preview = skeleton.locator('.iris-file-preview')
      await expect(preview).toHaveCSS('border-radius', '4px')
      const rect = await preview.boundingBox()
      const caption = await skeleton
        .locator('.tile-placeholder-label')
        .boundingBox()
      expect(caption!.width).toBeLessThan(rect!.width)
      release()
      const file = page.locator('.iris-file').first()
      await expect(file).toBeVisible()
      expect(await file.locator('.iris-file-preview').boundingBox()).toEqual(
        rect
      )
      expect(
        (await file.locator('.iris-file-caption').boundingBox())!.y
      ).toBeCloseTo(caption!.y, 0)
    }
  )
  test(
    'lasso stays active when the starting tile unmounts on ' + path,
    async ({ page }) => {
      await page.setViewportSize({ width: 1100, height: 770 })
      await mockAtlas(page, 100, 100)
      await page.goto(path)
      const start = page.locator('.grid-tile[data-index="0"] .iris-file')
      await start.click()
      const color = await start
        .locator('.iris-file-name')
        .evaluate((el) => getComputedStyle(el).backgroundColor)
      const rect = (await start.boundingBox())!
      await page.mouse.move(rect.x + 20, rect.y + 20)
      await page.mouse.down()
      await page.mouse.move(rect.x + rect.width + 60, 600, { steps: 5 })
      await expect(page.locator('.selection-box')).toBeVisible()
      await page.evaluate(() => scrollTo(0, 1400))
      await expect(start).toHaveCount(0)
      const label = page
        .locator('.iris-file[aria-pressed=true] .iris-file-name')
        .first()
      await expect(label).toHaveCSS('background-color', color, {
        timeout: 2000,
      })
      await page.mouse.up()
      await expect(label).toHaveCSS('background-color', color)
      await page
        .locator('.selection-bar')
        .getByRole('button', { name: 'actions' })
        .focus()
      await expect(label).not.toHaveCSS('background-color', color)
    }
  )
  test('grid selection, shortcuts and marquee on ' + path, async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 870 })
    await mockAtlas(page, 32, 32)
    await page.goto(path)
    const tile = (i: number) =>
      page.locator('.grid-tile[data-index="' + i + '"] .iris-file')
    const selected = () =>
      page
        .locator('.grid-tile:has([aria-pressed=true])')
        .evaluateAll((nodes) =>
          nodes.map((node) => Number(node.getAttribute('data-index')))
        )
    const bar = page.locator('.selection-bar')
    const preview = tile(1).locator('.preview')
    await expect(preview).toBeVisible()
    const idle = await preview.evaluate(
      (el) => getComputedStyle(el).borderTopColor
    )
    await tile(1).click()
    const fill = await tile(1)
      .locator('.iris-file-preview')
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    await expect(preview).not.toHaveCSS('border-top-color', fill)
    if (path === '/xs')
      await expect(preview.locator('.miniatures > span').first()).toHaveCSS(
        'border-top-color',
        await preview.evaluate((el) => getComputedStyle(el).borderTopColor)
      )
    await expect(bar).toHaveCount(0)
    await tile(3).click({ modifiers: ['Meta'] })
    expect(await selected()).toEqual([1, 3])
    await expect(bar).toBeVisible()
    await tile(1).click({ modifiers: ['Meta'] })
    expect(await selected()).toEqual([3])
    await expect(preview).toHaveCSS('border-top-color', idle)
    await expect(bar).toHaveCount(0)
    await tile(3).click({ modifiers: ['Shift'] })
    expect(await selected()).toEqual([1, 2, 3])
    await tile(0).click()
    expect(await selected()).toEqual([0])
    await page.keyboard.press('Meta+a')
    await expect(page.getByText('32 selected')).toBeVisible()
    await page.keyboard.press('Escape')
    expect(await selected()).toEqual([])
    const a = (await tile(0).boundingBox())!
    const b = (await tile(5).boundingBox())!
    await page.mouse.move(a.x + 10, a.y + 10)
    await page.mouse.down()
    await page.mouse.move(b.x + 20, b.y + 20, { steps: 6 })
    const box = page.locator('.selection-box')
    await expect(box).toBeVisible()
    await expect(box).toHaveCSS('mix-blend-mode', 'difference')
    await expect(box).toHaveCSS('outline', 'rgb(255, 255, 255) solid 2px')
    await expect(box).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await page.mouse.up()
    expect(await selected()).toEqual([0, 1, 4, 5])
    await expect(page.getByText('4 selected')).toBeVisible()
    await page.mouse.click(a.x + a.width + 5, a.y + 30)
    await expect(page.locator('.selection-bar')).toHaveCount(0)
    expect(await selected()).toEqual([])
  })
}

test('toggling the actions menu keeps the selected files', async ({ page }) => {
  await mockAtlas(page)
  await page.goto('/xs/examples')
  const tiles = page.locator('.iris-file')
  await tiles.first().click()
  await tiles.nth(1).click({ modifiers: ['Shift'] })
  const bar = page.getByRole('group', { name: 'Selection', exact: true })
  const trigger = bar.getByRole('button', { name: 'actions' })
  await expect(bar.getByRole('button')).toHaveCount(1)
  await trigger.click()
  await expect(page.getByRole('menu')).toBeVisible()
  await trigger.click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.locator('.iris-file[aria-pressed=true]')).toHaveCount(2)
  await trigger.click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(bar).toContainText('2 selected')
  await page.mouse.click(2, 2)
  await expect(bar).toHaveCount(0)
})

async function selectAction(page: Page, action: string) {
  await page
    .getByRole('group', { name: 'Selection', exact: true })
    .getByRole('button', { name: 'actions' })
    .click()
  await page.getByRole('menuitem', { name: action, exact: true }).click()
}

async function chooseAction(page: Page, action: string) {
  await selectAction(page, action)
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

test('bulk remove confirms and resolves stable IDs before refreshing once', async ({
  page,
}) => {
  const calls = await mockAtlas(page, 5)
  await page.goto('/xs/examples')
  const tiles = page.locator('.iris-file')
  await tiles.first().click()
  await tiles.nth(2).click({ modifiers: ['Shift'] })
  const dialog = await chooseAction(page, 'remove')
  expect(calls('RemoveFromCollectionMutation')).toHaveLength(0)
  await dialog.getByText('cancel').click()
  await expect(page.getByText('3 selected')).toBeVisible()
  await chooseAction(page, 'remove')
  const times: number[] = []
  page.on('request', (request) => {
    if (request.postData()?.includes('RemoveFromCollectionMutation'))
      times.push(Date.now())
  })
  await dialog.getByRole('button', { name: 'remove' }).click()
  await expect(dialog.getByRole('progressbar')).toBeVisible()
  await expect(page.locator('.iris-file-name')).toHaveText(['Item 3', 'Item 4'])
  expect(calls('RemoveFromCollectionMutation').map((x) => x.contentId)).toEqual(
    ['10', '11', '12']
  )
  expect(times[1] - times[0]).toBeGreaterThanOrEqual(285)
  expect(calls('CollectionContentsGridQuery')).toHaveLength(2)
})

test('bulk add keeps collection order and refuses self nesting', async ({
  page,
}) => {
  const calls = await mockAtlas(page, 3, 5)
  await page.goto('/xs')
  const tiles = page.locator('.iris-file')
  await tiles.first().click()
  await tiles.nth(1).click({ modifiers: ['Meta'] })
  const dialog = await chooseAction(page, 'add to collection')
  await dialog.getByRole('button', { name: 'Collection 0' }).click()
  await expect(dialog).toContainText('cannot contain itself')
  expect(calls('AddEntityToCollectionMutation')).toHaveLength(0)
  await dialog.getByText('close').click()
  await chooseAction(page, 'add to collection')
  await dialog.getByRole('button', { name: 'Collection 3' }).click()
  await expect(dialog).toHaveCount(0)
  expect(calls('AddEntityToCollectionMutation')).toEqual(
    ['2', '1'].map((entityId) => ({
      id: '4',
      entityId,
      entityType: 'COLLECTION',
    }))
  )
})

test('bulk move reports individual errors and continues in order', async ({
  page,
}) => {
  await mockAtlas(page, 4)
  const ids: string[] = []
  await page.route('**/graphql', (route) => {
    const req = route.request().postDataJSON()
    if (req.operationName === 'RepositionCollectionContentMutation') {
      ids.push(req.variables.contentId)
      if (req.variables.contentId === '11')
        return route.fulfill({ json: { errors: [{ message: 'Item locked' }] } })
    }
    return route.fallback()
  })
  await page.goto('/xs/examples')
  const tiles = page.locator('.iris-file')
  await tiles.first().click()
  await tiles.nth(2).click({ modifiers: ['Shift'] })
  const dialog = await chooseAction(page, 'move to start')
  await dialog.getByRole('button', { name: 'move to start' }).click()
  await expect(dialog).toContainText('2 completed, 1 failed')
  await expect(dialog).toContainText('#11 — item locked')
  expect(ids).toEqual(['12', '11', '10'])
})

test('bulk range crosses unloaded pages, checks only IDs and can be stopped', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 770 })
  const calls = await mockAtlas(page, 3, 48)
  await page.goto('/xs')
  await page.locator('.iris-file').first().click()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  const last = page.locator('[data-index="47"] .iris-file')
  await last.click({ modifiers: ['Shift'] })
  await expect(page.getByText('48 selected')).toBeVisible()
  expect(calls('CollectionTilesQuery').map((x) => x.page)).toEqual([1, 4])
  expect(calls('SelectedCollectionsQuery')).toHaveLength(0)
  const dialog = await chooseAction(page, 'publish')
  // Stop while the first mutation is still in flight.
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/graphql', async (route) => {
    if (
      route.request().postDataJSON().operationName ===
      'PublishCollectionMutation'
    )
      await pending
    await route.fallback()
  })
  const first = page.waitForRequest(
    (req) => !!req.postData()?.includes('PublishCollectionMutation')
  )
  await dialog.getByRole('button', { name: 'publish' }).click()
  await first
  await dialog.getByRole('button', { name: 'stop' }).click()
  release()
  await expect(dialog).toHaveCount(0)
  expect(calls('SelectedCollectionsQuery').map((x) => x.page)).toEqual([
    1, 2, 3, 4,
  ])
  expect(calls('PublishCollectionMutation')).toEqual([
    { id: '1', regenerate: false },
  ])
  await expect(page.getByText(/47 not run/).first()).toBeVisible()
})

test('bulk operation aborts before writing if a selected item changed', async ({
  page,
}) => {
  const calls = await mockAtlas(page, 2)
  await page.route('**/graphql', (route) => {
    if (
      route.request().postDataJSON().operationName === 'SelectedContentsQuery'
    ) {
      return route.fulfill({
        json: {
          data: {
            me: {
              id: 2,
              collection: {
                id: 1,
                counts: { contents: 2 },
                contents: [{ id: 11 }, { id: 10 }],
              },
            },
          },
        },
      })
    }
    return route.fallback()
  })
  await page.goto('/xs/examples')
  await page.locator('.iris-file').first().click()
  await page.keyboard.press('Meta+a')
  const dialog = await chooseAction(page, 'remove')
  await dialog.getByRole('button', { name: 'remove' }).click()
  await expect(dialog).toContainText('grid changed')
  expect(calls('RemoveFromCollectionMutation')).toHaveLength(0)
})

test('bulk move stops on rate limit without retrying', async ({ page }) => {
  await mockAtlas(page, 4)
  const ids: string[] = []
  await page.route('**/graphql', (route) => {
    const req = route.request().postDataJSON()
    if (req.operationName === 'RepositionCollectionContentMutation') {
      ids.push(req.variables.contentId)
      return route.fulfill({
        status: 429,
        json: { errors: [{ message: 'Too many requests' }] },
      })
    }
    return route.fallback()
  })
  await page.goto('/xs/examples')
  await page.locator('.iris-file').first().click()
  await page.keyboard.press('Meta+a')
  const dialog = await chooseAction(page, 'move to end')
  await dialog.getByRole('button', { name: 'move to end' }).click()
  await expect(dialog).toContainText('1 failed, 3 not run')
  expect(ids).toEqual(['10'])
})

test('drag from the gutter auto-scrolls into unmounted rows and keeps the original anchor', async ({
  page,
}) => {
  await mockAtlas(page, 100, 100)
  await page.setViewportSize({ width: 1100, height: 770 })
  await page.goto('/xs')
  const tile = page.locator('.iris-file').first()
  const rect = (await tile.boundingBox())!
  await page.mouse.move(rect.x + rect.width + 5, rect.y + 20)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width + 30, 765, { steps: 4 })
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(820)
  await expect(page.locator('.iris-files:focus-within')).toHaveCount(1)
  await page.mouse.up()
  await expect(page.locator('.selection-box')).toHaveCount(0)
  await page.evaluate(() => scrollTo(0, 0))
  await expect(
    page.locator('.grid-tile[data-index="1"] .iris-file')
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page.locator('.grid-tile[data-index="0"] .iris-file')
  ).toHaveAttribute('aria-pressed', 'false')
  await expect(
    page.locator('.grid-tile[data-index="5"] .iris-file')
  ).toHaveAttribute('aria-pressed', 'true')
})

test.describe('touch selection', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 680 } })
  test('bulk adds selected contents in grid order on a phone', async ({
    page,
  }) => {
    const calls = await mockAtlas(page, 4, 3)
    await page.goto('/xs/examples')
    const tiles = page.locator('.iris-file')
    await tiles.first().tap()
    await tiles.nth(1).tap()
    await expect(page.getByText('2 selected')).toBeVisible()
    const bar = page.locator('.selection-bar')
    expect(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true
    )
    const dialog = await chooseAction(page, 'add to collection')
    await dialog.getByRole('button', { name: 'Collection 1' }).click()
    await expect(dialog).toHaveCount(0)
    expect(calls('AddEntityFromContentToCollectionMutation')).toEqual(
      ['11', '10'].map((contentId) => ({ id: '2', contentId }))
    )
  })
})

test('bulk unpublish skips collections without an endpoint', async ({
  page,
}) => {
  const calls = await mockAtlas(page, 2, 3)
  await page.route('**/graphql', (route) => {
    if (
      route.request().postDataJSON().operationName ===
      'SelectedCollectionsQuery'
    ) {
      return route.fulfill({
        json: {
          data: {
            me: {
              id: 2,
              counts: { collections: 3 },
              collections: [
                { id: 1, key: null },
                { id: 2, key: 'active' },
                { id: 3, key: null },
              ],
            },
          },
        },
      })
    }
    return route.fallback()
  })
  await page.goto('/xs')
  await page.locator('.iris-file').first().click()
  await page.keyboard.press('Meta+a')
  const dialog = await chooseAction(page, 'unpublish')
  expect(calls('UnpublishCollectionMutation')).toHaveLength(0)
  await dialog.getByRole('button', { name: 'unpublish' }).click()
  await expect(page.getByText('1 completed, 2 skipped').first()).toBeVisible()
  expect(calls('UnpublishCollectionMutation')).toEqual([{ id: '2' }])
})

test('bulk add on home uses the global contents order', async ({ page }) => {
  const calls = await mockAtlas(page, 4, 2)
  await page.goto('/home')
  const tiles = page.locator('.iris-file')
  await tiles.first().click()
  await tiles.nth(2).click({ modifiers: ['Meta'] })
  const dialog = await chooseAction(page, 'add to collection')
  await dialog.getByRole('button', { name: 'Collection 0' }).click()
  await expect(page.getByText('2 completed').first()).toBeVisible()
  expect(calls('SelectedHomeQuery')).toHaveLength(1)
  expect(
    calls('AddEntityFromContentToCollectionMutation').map(
      (item) => item.contentId
    )
  ).toEqual(['12', '10'])
})

async function selectRange(page: Page, path: string, count: number) {
  await page.goto(path)
  const tiles = page.locator('.iris-file')
  await tiles.first().click()
  await tiles.nth(count - 1).click({ modifiers: ['Shift'] })
}

test('ZIP includes only selected originals, text and links in grid order', async ({
  page,
}) => {
  await mockAtlas(page, 5)
  const urls = [
    'https://static.atlas.auspic.es/1/a.png',
    'https://static.example.org/2',
  ]
  const requests: string[] = []
  await page.route(urls[0], (route) => route.abort('failed'))
  await page.route('**/__atlas-original/1/a.png', (route) => {
    requests.push(urls[0])
    return route.fulfill({
      contentType: 'application/octet-stream',
      body: Buffer.from([0, 255, 1]),
    })
  })
  await page.route('https://static.example.org/**', (route) => {
    requests.push(route.request().url())
    return route.fulfill({
      body: Buffer.from([0, 255, requests.length]),
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  })
  await page.route('**/graphql', (route) => {
    const { operationName, variables } = route.request().postDataJSON()
    if (operationName !== 'SelectedContentsQuery' || !variables.download)
      return route.fallback()
    const contents = [
      { __typename: 'Image', url: urls[0], name: 'a.png?size=20' },
      { __typename: 'Attachment', url: urls[1], name: 'a.png' },
      { __typename: 'Text', body: 'Mañana' },
      { __typename: 'Link', url: 'https://example.org/article' },
      {
        __typename: 'Image',
        url: 'https://static.example.org/3',
        name: 'excluded.png',
      },
    ].map((file, i) => ({ id: 10 + i, file }))
    return route.fulfill({
      json: {
        data: {
          me: {
            id: 2,
            collection: { id: 1, counts: { contents: 5 }, contents },
          },
        },
      },
    })
  })
  await selectRange(page, '/xs/examples', 4)
  const ready = page.waitForEvent('download')
  await selectAction(page, 'download zip')
  const download = await ready
  expect(download.suggestedFilename()).toBe('examples.zip')
  const zip = await download.path()
  expect(
    execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n')
  ).toEqual(['1 a.png', '2 a.png', '3 text.txt', '4 link.txt'])
  expect(execFileSync('unzip', ['-p', zip])).toEqual(
    Buffer.concat([
      Buffer.from([0, 255, 1, 0, 255, 2]),
      Buffer.from('Mañanahttps://example.org/article'),
    ])
  )
  expect(requests).toEqual(urls)
  await expect(page.getByText('4 selected')).toBeVisible()
})

test('ZIP pages through collections and stores nested collections as links', async ({
  page,
}) => {
  await mockAtlas(page, 51, 2)
  const pages: string[] = []
  await page.route('**/graphql', (route) => {
    const {
      operationName,
      variables: { page, per, id, download },
    } = route.request().postDataJSON()
    if (operationName !== 'SelectedContentsQuery' || !download)
      return route.fallback()
    pages.push(id + '/' + page)
    const offset = (page - 1) * per
    const contents = Array.from(
      { length: Math.min(per, 51 - offset) },
      (_, i) => ({
        id: offset + i + 10,
        file:
          offset + i === 0
            ? {
                __typename: 'Collection',
                id: 1,
                slug: 'collection-0',
                title: '../back',
                counts: { contents: 51 },
              }
            : { __typename: 'Text', body: 'note' },
      })
    )
    return route.fulfill({
      json: {
        data: {
          me: {
            id: 2,
            collection: {
              id: id === 'collection-0' ? 1 : 2,
              counts: { contents: 51 },
              contents,
            },
          },
        },
      },
    })
  })
  await selectRange(page, '/xs', 2)
  const ready = page.waitForEvent('download')
  await selectAction(page, 'download zip')
  const zip = await (await ready).path()
  const files = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' })
    .trim()
    .split('\n')
  expect(files).toHaveLength(104)
  expect(files[1]).toBe('1 Collection 0/01 .._back.txt')
  expect(files.at(-1)).toBe('2 Collection 1/51 text.txt')
  expect(
    execFileSync('unzip', ['-p', zip, files[1]], { encoding: 'utf8' })
  ).toBe(new URL('/xs/collection-0', page.url()).href)
  expect(pages).toEqual([
    'collection-0/1',
    'collection-0/2',
    'collection-1/1',
    'collection-1/2',
  ])
})

test('failed and stopped ZIPs keep the selection and save no partial file', async ({
  page,
}) => {
  await mockAtlas(page)
  const downloads: string[] = []
  page.on('download', (d) => downloads.push(d.suggestedFilename()))
  await page.route('**/graphql', (route) => {
    if (route.request().postDataJSON().operationName !== 'SelectedHomeQuery')
      return route.fallback()
    const contents = [
      { id: 10, file: { __typename: 'Text', body: 'first' } },
      {
        id: 11,
        file: {
          __typename: 'Attachment',
          url: 'https://static.example.org/file',
          name: 'report.pdf',
        },
      },
    ]
    return route.fulfill({
      json: { data: { me: { id: 2, counts: { contents: 2 }, contents } } },
    })
  })
  await page.route('https://static.example.org/file', (route) =>
    route.fulfill({
      status: 404,
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  )
  await selectRange(page, '/home', 2)
  const dialog = await chooseAction(page, 'download zip')
  await expect(dialog).toContainText('report.pdf')
  await dialog.getByText('close').click()
  let finish!: () => void
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  await page.route('https://static.example.org/file', async (route) => {
    await pending
    await route.abort()
  })
  await chooseAction(page, 'download zip')
  await expect(dialog).toContainText('1 of 2')
  await dialog.getByText('stop').click()
  await expect(dialog).toHaveCount(0)
  finish()
  await expect(page.getByText('2 selected')).toBeVisible()
  expect(downloads).toEqual([])
})
