// Exercise public interactions only, so these tests can survive the UI migration.
const { test, expect } = require('playwright/test')
const url = process.env.ATLAS_URL || 'http://127.0.0.1:8108/'
test.use({ reducedMotion: 'reduce', viewport: { width: 1360, height: 830 } })

test('时间轴跨过公元前后，首尾年份仍可访问', async ({ page }) => {
  await page.goto(url + '?year=-1')
  const time = page.getByRole('slider', { name: '历史年份' })
  await expect(time).toHaveAttribute('aria-valuenow', '-1')
  await page.keyboard.press('ArrowRight')
  await expect(time).toHaveAttribute('aria-valuenow', '1')
  await page.keyboard.press('ArrowLeft')
  await expect(time).toHaveAttribute('aria-valuenow', '-1')
  await page.keyboard.press('Home')
  await expect(time).toHaveAttribute('aria-valuenow', '-2070')
  await page.keyboard.press('End')
  await expect(time).toHaveAttribute('aria-valuenow', '1949')
})

test('切换史料、地势与城市后能回到原年份', async ({ page }) => {
  await page.goto(url + '?year=240')
  await page.getByRole('button', { name: /蜀汉.*成都/ }).click()
  const detail = page.getByRole('region', { name: '地图详情' })
  const plot = detail.locator('canvas')
  await expect(plot).toHaveAttribute('aria-description', /263年.*940,000.*102,000/)
  await detail.getByRole('button', { name: '地势', exact: true }).click()
  await expect(detail).toContainText('现代地势')
  await plot.click()
  await expect(detail).toContainText('海拔约')
  await detail.getByRole('button', { name: '代表城市' }).click()
  await expect(plot).toHaveAttribute('aria-description', /成都.*汉中/)
  await page.keyboard.press('Escape')
  await expect(detail).toBeHidden()
  await expect(page.getByRole('slider', { name: '历史年份' })).toHaveAttribute('aria-valuenow', '240')
})

test('两侧独立改年，叠加链接可恢复，退出回到原图', async ({ page }) => {
  await page.goto(url + '?year=240')
  await page.getByRole('button', { name: '跨朝代疆域对比' }).click()
  const left = page.getByRole('slider', { name: '左侧年份' })
  const right = page.getByRole('slider', { name: '右侧年份' })
  await left.press('ArrowRight')
  await expect(left).toHaveAttribute('aria-valuetext', '前99年')
  await expect(right).toHaveAttribute('aria-valuetext', '741年')
  await page.getByRole('button', { name: '叠加', exact: true }).click()
  await expect(page).toHaveURL(
    (u) => u.searchParams.get('left') === '-99' && u.searchParams.get('mode') === 'overlay',
  )
  await page.reload()
  await expect(left).toHaveAttribute('aria-valuetext', '前99年')
  await expect(page.getByRole('button', { name: '叠加', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: '退出对比' }).click()
  await expect(page.getByRole('slider', { name: '历史年份' })).toHaveAttribute('aria-valuenow', '240')
})

test('手机布局可交换政权、拖动分屏并查看相邻疆域', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  try {
    await page.goto(url + '?compare=1&left=240&leftKey=曹魏&right=240&rightKey=蜀汉')
    await page.getByRole('button', { name: '交换左右政权' }).tap()
    await expect(page.getByRole('button', { name: /左侧 蜀汉/ })).toBeVisible()
    const slider = page.getByRole('slider', { name: '分屏位置' })
    const box = await slider.boundingBox()
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + box.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(275, y, { steps: 5 })
    await page.mouse.up()
    await expect.poll(async () => Number(await slider.getAttribute('aria-valuenow'))).toBeGreaterThan(70)
    await page.getByRole('button', { name: '叠加', exact: true }).tap()
    await expect(page.getByText('无重合', { exact: true })).toBeVisible()
  } finally {
    await page.close()
  }
})

test('搜索与图层可用，高程只在首次打开地势时加载', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  let grids = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/height-grid.js')) grids++
  })
  await page.goto(url + '?year=-2070')
  await page.locator('#search').click()
  const search = page.getByRole('textbox', { name: '朝代、年份或城邑' })
  await search.fill('240年')
  await search.press('Enter')
  await page.locator('#layers').click()
  await page.locator('#menu').getByRole('button', { name: '都城' }).click()
  await expect(page.locator('#capitalKey')).toBeVisible()
  await page.keyboard.press('Escape')
  expect(grids).toBe(0)
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: /蜀汉.*成都/ }).click()
    await page.getByRole('button', { name: '地势', exact: true }).click()
    await expect(page.locator('#popup')).toContainText('现代地势')
    await page.keyboard.press('Escape')
  }
  expect(grids).toBe(1)
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#scrub')).toHaveAttribute('aria-valuenow', '241')
  expect(errors).toEqual([])
})

test('表单切换到同年其他政权，关闭弹窗和退出对比互不影响', async ({ page }) => {
  await page.goto(url + '?year=240&compare=1&from=bookmark')
  await page.getByRole('button', { name: /左侧 西汉/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('[name=period]').selectOption({ index: 8 })
  await dialog.locator('[name=polity]').selectOption('蜀汉')
  await dialog.getByRole('button', { name: '应用' }).click()
  await expect(page.getByRole('button', { name: /左侧 蜀汉/ })).toBeVisible()
  await page.locator('#compareNotes').click()
  await expect(dialog).toContainText('263年')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.locator('#compareView')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#scrub')).toHaveAttribute('aria-valuenow', '240')
  await expect(page).toHaveURL(
    (u) => u.searchParams.get('from') === 'bookmark' && !u.searchParams.has('compare'),
  )
})

test('拖动与回退恢复年份，重复进入对比后主图视角保留', async ({ page }) => {
  await page.goto(url + '?year=240')
  const time = page.locator('#scrub')
  await expect(time).toHaveAttribute('aria-valuenow', '240')
  const bar = await time.boundingBox()
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2)
  await page.mouse.down()
  await page.mouse.move(bar.x + bar.width, bar.y + bar.height / 2)
  await page.mouse.up()
  await expect(time).toHaveAttribute('aria-valuenow', '1949')
  await expect(page).toHaveURL((u) => u.searchParams.get('year') === '1949')
  await page.evaluate(() => history.pushState(null, '', '?year=240'))
  await expect(page).toHaveURL((u) => u.searchParams.get('year') === '240')
  await page.evaluate(() => history.back())
  await expect(page).toHaveURL((u) => u.searchParams.get('year') === '1949')
  await expect(time).toHaveAttribute('aria-valuenow', '1949')
  await page.evaluate(() => history.forward())
  await expect(page).toHaveURL((u) => u.searchParams.get('year') === '240')
  await expect(time).toHaveAttribute('aria-valuenow', '240')
  await page.locator('#plus').click()
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  const size = await page.locator('#scale').evaluate((el) => el.style.width)
  for (let i = 0; i < 2; i++) {
    await page.locator('#compare').click()
    await page.locator('#minus').click()
    await page.locator('#exitCompare').click()
  }
  await expect.poll(() => page.locator('#scale').evaluate((el) => el.style.width)).toBe(size)
})

test('悬停、呼吸边界与立体视图在启用动画时仍可交互', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(url + '?year=240')
  await expect(page.locator('#borderLight')).toBeVisible()
  const shu = page.getByRole('button', { name: /蜀汉.*成都/ })
  await shu.hover()
  await expect(page.locator('#areaPreview')).toHaveClass(/lit/)
  await expect(page.locator('#aura')).toBeVisible()
  const area = await page.locator('#areaPreview').boundingBox()
  await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5)
  await expect(shu).toHaveClass(/preview/)
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.locator('#popup canvas')).toHaveAttribute('aria-description', /940,000/)
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#scrub')).toHaveAttribute('aria-valuenow', '241')
  expect(errors).toEqual([])
})

test('立体图中可用方向键查看史料和城市，时间轴保持原年份', async ({ page }) => {
  await page.goto(url + '?year=240')
  await page.getByRole('button', { name: /蜀汉.*成都/ }).click()
  const detail = page.getByRole('region', { name: '地图详情' })
  const plot = detail.locator('canvas')
  const reading = detail.locator('[aria-live]')
  await expect(detail.getByRole('link')).toHaveCount(2)
  await expect.poll(() => plot.evaluate((c) => c.width)).toBeGreaterThan(300)
  await plot.press('ArrowRight')
  await expect(reading).toContainText('940,000')
  await plot.press('ArrowRight')
  await expect(reading).toContainText('102,000')
  await detail.getByRole('button', { name: '代表城市' }).click()
  await expect(detail.getByRole('link')).toHaveCount(0)
  await plot.press('ArrowRight')
  await expect(reading).toContainText('都城 · 成都')
  await expect(page.locator('#scrub')).toHaveAttribute('aria-valuenow', '240')
  await detail.getByRole('button', { name: '关闭立体地图' }).click()
  await expect(detail).toBeHidden()
})

test('高程首次请求失败后可直接重试', async ({ page }) => {
  let attempts = 0
  await page.route('**/assets/height-grid.js', (route) =>
    ++attempts === 1 ? route.abort() : route.continue(),
  )
  await page.goto(url + '?year=240')
  await page.getByRole('button', { name: /蜀汉.*成都/ }).click()
  const detail = page.getByRole('region', { name: '地图详情' })
  const terrain = detail.getByRole('button', { name: '地势', exact: true })
  await terrain.click()
  await expect(detail).toContainText('高程数据加载失败')
  await terrain.click()
  await expect(detail).toContainText('现代地势')
  await detail.locator('canvas').click()
  await expect(detail).toContainText('海拔约')
  expect(attempts).toBe(2)
})

test('高程加载期间切换政权，旧请求不会覆盖新详情', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const { promise, resolve } = Promise.withResolvers()
  await page.route('**/assets/height-grid.js', async (route) => {
    await promise
    await route.continue()
  })
  await page.goto(url + '?year=240')
  await page.getByRole('button', { name: /蜀汉.*成都/ }).click()
  const detail = page.getByRole('region', { name: '地图详情' })
  const terrain = detail.getByRole('button', { name: '地势', exact: true })
  const request = page.waitForRequest('**/assets/height-grid.js')
  await terrain.click()
  await request
  await expect(detail).toContainText('加载地势')
  await detail.getByRole('button', { name: '代表城市' }).click()
  await expect(detail).toContainText('成都')
  await page.getByRole('button', { name: /曹魏.*洛阳/ }).click()
  await expect(detail.getByRole('button', { name: '人口与兵力' })).toHaveAttribute('aria-pressed', 'true')
  await terrain.click()
  resolve()
  await expect(detail).toContainText('现代地势')
  await detail.getByRole('button', { name: '代表城市' }).click()
  await expect(detail).toContainText('洛阳')
  await expect(detail).not.toContainText('成都')
  expect(errors).toEqual([])
})

test('本地布局预览可切换侧栏和纵向索引后回到主图', async ({ page }) => {
  await page.goto(url + '?year=240&variant=A')
  const next = page.locator('#prototypeBar').getByRole('button', { name: '→' })
  await next.click()
  await expect(page.locator('#alternate h2')).toContainText('三国')
  await expect(page.locator('#card')).toBeHidden()
  await next.click()
  await expect(page.locator('#alternate').getByRole('button', { name: '三国' })).toBeVisible()
  await expect(page.locator('#bands')).toBeHidden()
  await next.click()
  await expect(page.locator('#card')).toBeVisible()
  await expect(page.locator('#alternate')).toBeHidden()
})
