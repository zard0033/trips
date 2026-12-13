import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PAGE = 'kumamoto-2027-05/';
const BEFORE_TRIP = new Date('2027-03-01T10:00:00+09:00');
const ASO_NOON = new Date('2027-05-25T11:45:00+09:00');
const THEMES = ['castle', 'aso', 'garden'];

async function open(page: Page, at: Date) {
  await page.route('**/api.exchangerate-api.com/**', (route) => route.fulfill({ json: { rates: { TWD: 0.21 } } }));
  await page.route('**/api.open-meteo.com/**', (route) => route.abort());
  await page.clock.setFixedTime(at);
  await page.goto(PAGE);
}

test('出發前打開是總覽，有倒數、航班和匯率', async ({ page }) => {
  await open(page, BEFORE_TRIP);
  await expect(page.locator('#tab-0')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-countdown]')).toHaveText('還有 83 天出發');
  await expect(page.locator('#panel-0')).toContainText('JX316');
  await expect(page.locator('#panel-0')).toContainText('JX317');
  await expect(page.locator('[data-fx]')).toHaveText('¥1,000 ≈ NT$210.0');
});

test('旅途中打開是今天，下一站標對，頁首換成當天主角', async ({ page }) => {
  await open(page, ASO_NOON);
  await expect(page.locator('#tab-3')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-3 [data-next]')).toContainText('阿蘇午餐');
  await expect(page.locator('.kumamoto')).toHaveAttribute('data-theme', 'aso');
  await expect(page.locator('[data-countdown]')).toHaveText('今天是旅程第 3 天');
});

test('換天時主角跟著換', async ({ page }) => {
  await open(page, BEFORE_TRIP);
  for (const [i, theme] of ['eat', ...THEMES, 'eat', 'eat'].entries()) {
    await page.locator(`#tab-${i + 1}`).click();
    await expect(page.locator('.kumamoto')).toHaveAttribute('data-theme', theme);
  }
});

test('打卡後重新整理還在', async ({ page }) => {
  await open(page, ASO_NOON);
  const stamp = page.locator('[data-stamp-id="2027-05-25:草千里"]');
  await stamp.click();
  await expect(stamp).toHaveAttribute('aria-pressed', 'true');
  await expect(stamp.getByText('到了')).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-stamp-id="2027-05-25:草千里"]')).toHaveAttribute('aria-pressed', 'true');
});

for (const [width, height] of [[390, 844], [360, 740]]) {
  test(`手機 ${width}×${height} 第一屏看得到下一站（已走過的站收起來）`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, ASO_NOON);
    const box = await page.locator('#panel-3 [data-next]').boundingBox();
    expect(box).not.toBeNull();
    // 下一站至少要有 150px 在畫面內
    expect(box!.y + 150).toBeLessThanOrEqual(height);
  });
}

test('給長輩的尺寸：按鈕與地圖連結至少 48px，內文至少 18px，分頁地區至少 16px', async ({ page }) => {
  await open(page, ASO_NOON);
  const small = await page.locator('#panel-3 .stamp, #panel-3 .map-link, [role="tab"]').evaluateAll((els) =>
    els.filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect().height).filter((h) => h < 48));
  expect(small).toEqual([]);
  // 打卡鈕不能整排消失：阿蘇這天有 3 站
  await expect(page.locator('#panel-3 .stamp')).toHaveCount(3);
  expect(await page.locator('.day-area').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  expect(await page.locator('#panel-3 .note').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
});

test('320px 寬沒有水平溢出，分頁文字不超出自己那格', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, ASO_NOON);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const clipped = await page.locator('[role="tab"]').evaluateAll((els) =>
    els.filter((el) => el.querySelector('.day-area')!.getBoundingClientRect().width > el.getBoundingClientRect().width).map((el) => el.id));
  expect(clipped).toEqual([]);
});

for (const [i, name] of ['總覽', '吃逛', '城', '阿蘇', '水前寺'].entries()) {
  test(`${name}：沒有 WCAG 2.1 AA 違規`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, BEFORE_TRIP);
    await page.locator(`#tab-${i}`).click();
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
