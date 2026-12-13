import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PAGE = 'busan-2027-04/';
const BEFORE_TRIP = new Date('2027-03-01T10:00:00+09:00');
// 12:05 放行李那站到 12:35 前都還算下一站，所以停在 12:40：下一站應該是 12:45 的 Spa Land
const DAY1_AFTERNOON = new Date('2027-04-10T12:40:00+09:00');

async function stubApis(page: Page, opts: { fx?: 'ok' | 'fail'; weather?: 'ok' | 'fail' } = {}) {
  await page.route('**/api.exchangerate-api.com/**', (route) =>
    opts.fx === 'fail' ? route.fulfill({ status: 500, body: '' }) : route.fulfill({ json: { rates: { TWD: 0.0234 } } }));
  await page.route('**/api.open-meteo.com/**', (route) =>
    opts.weather === 'fail'
      ? route.fulfill({ status: 500, body: '' })
      : route.fulfill({ json: { daily: {
        time: ['2027-04-10', '2027-04-11'],
        temperature_2m_max: [18.4, 17.2], temperature_2m_min: [10.6, 9.9], precipitation_probability_max: [20, 60],
      } } }));
}

async function open(page: Page, at: Date, opts?: Parameters<typeof stubApis>[1]) {
  await stubApis(page, opts);
  await page.clock.setFixedTime(at);
  await page.goto(PAGE);
}

test.describe('預設分頁與下一站', () => {
  test('出發前打開是總覽，並顯示倒數', async ({ page }) => {
    await open(page, BEFORE_TRIP);
    await expect(page.getByRole('tab', { name: /總覽/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-countdown]')).toHaveText('還有 40 天出發');
  });

  test('旅途中打開是今天，下一站標在 12:45', async ({ page }) => {
    await open(page, DAY1_AFTERNOON);
    await expect(page.getByRole('tab', { name: /10/ })).toHaveAttribute('aria-selected', 'true');
    const next = page.locator('#panel-1 [data-next]');
    await expect(next).toHaveCount(1);
    await expect(next).toContainText('新世界 Spa Land');
    await expect(next.getByText('下一站')).toBeVisible();
    await expect(page.locator('[data-countdown]')).toHaveText('今天是旅程第 1 天');
  });
});

test.describe('分頁切換', () => {
  test('點每一天都切到對的面板', async ({ page }) => {
    await open(page, BEFORE_TRIP);
    for (const [i, title] of ['廣安里・汗蒸幕與無人機', '南浦・老街與市場', '海雲台・海岸列車', '影島・海邊與夕陽', '西面・最後採買'].entries()) {
      // 分頁按鈕上直接看得到地區，不用點進去
      await expect(page.locator(`#tab-${i + 1}`)).toContainText(title.split('・')[0]);
      // 星期從畫面上拿掉了，但螢幕報讀還要念得到
      await expect(page.locator(`#tab-${i + 1}`)).toHaveAccessibleName(/週[日一二三四五六]/);
      await page.locator(`#tab-${i + 1}`).click();
      await expect(page.locator(`#tab-${i + 1}`)).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator(`#panel-${i + 1} h2`)).toHaveText(title);
      await expect(page.locator(`#panel-${i + 1}`)).not.toHaveAttribute('inert');
    }
  });

  test('鍵盤左右鍵可以換天', async ({ page }) => {
    await open(page, BEFORE_TRIP);
    await page.locator('#tab-0').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#tab-1')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#tab-1')).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.locator('#tab-5')).toHaveAttribute('aria-selected', 'true');
  });

  test('整頁高度跟著目前那天，不被其他天撐高', async ({ page }) => {
    await open(page, DAY1_AFTERNOON);
    const { doc, body } = await page.evaluate(() => ({ doc: document.documentElement.scrollHeight, body: document.body.scrollHeight }));
    expect(doc).toBe(body);
    const trackH = await page.locator('[data-panels]').evaluate((el) => el.getBoundingClientRect().height);
    const panelH = await page.locator('#panel-1').evaluate((el) => el.getBoundingClientRect().height);
    expect(Math.abs(trackH - panelH)).toBeLessThan(2);
  });
});

test.describe('長時間開著與文字時段', () => {
  test('文字時段（上午）也會被標成下一站', async ({ page }) => {
    await open(page, new Date('2027-04-14T09:00:00+09:00'));
    await expect(page.locator('#panel-5 [data-next]')).toContainText('退房、寄放行李');
  });

  test('頁面一直開著，回到前景時下一站跟著時間更新', async ({ page }) => {
    await open(page, DAY1_AFTERNOON);
    await expect(page.locator('#panel-1 [data-next]')).toContainText('新世界 Spa Land');
    await page.clock.setFixedTime(new Date('2027-04-10T19:40:00+09:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('#panel-1 [data-next]')).toContainText('廣安里無人機秀');
    await expect(page.locator('[data-next]')).toHaveCount(1);
  });
});

test.describe('捲動', () => {
  test('在較短的一天往下捲，捲的是整頁，不是面板軌道', async ({ page }) => {
    await open(page, BEFORE_TRIP);
    await page.locator('#tab-4').click();
    await page.mouse.move(200, 600);
    await page.mouse.wheel(0, 500);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect(await page.locator('[data-panels]').evaluate((el) => el.scrollTop)).toBe(0);
  });
});

test.describe('蓋章', () => {
  test('localStorage 不能用時，蓋章仍可按，天氣匯率照常載入', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, DAY1_AFTERNOON);
    await expect(page.locator('[data-fx]')).toHaveText('₩1,000 ≈ NT$23.4');
    const stamp = page.locator('[data-stamp-id="2027-04-10:金海機場落地"]');
    await stamp.click();
    await expect(stamp).toHaveAttribute('aria-pressed', 'true');
    expect(errors).toEqual([]);
  });

  test('蓋了之後重新整理還在，再按一次可以取消', async ({ page }) => {
    await open(page, DAY1_AFTERNOON);
    const stamp = page.locator('[data-stamp-id="2027-04-10:金海機場落地"]');
    await expect(stamp).toHaveAttribute('aria-pressed', 'false');
    await stamp.click();
    await expect(stamp).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('[data-stamp-id="2027-04-10:金海機場落地"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-stamp-id="2027-04-10:金海機場落地"]').click();
    await expect(page.locator('[data-stamp-id="2027-04-10:金海機場落地"]')).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('匯率與天氣', () => {
  test('匯率正常時顯示換算', async ({ page }) => {
    await open(page, BEFORE_TRIP);
    await expect(page.locator('[data-fx]')).toHaveText('₩1,000 ≈ NT$23.4');
  });

  test('匯率抓不到時明說失敗，不顯示數字', async ({ page }) => {
    await open(page, BEFORE_TRIP, { fx: 'fail' });
    await expect(page.locator('[data-fx]')).toHaveText('匯率取得失敗');
  });

  test('15 天內顯示天氣，抓不到時明說失敗', async ({ page }) => {
    await open(page, new Date('2027-04-01T10:00:00+09:00'));
    await expect(page.locator('[data-weather-for="2027-04-10"]')).toHaveText('18°／11°　降雨 20%');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await stubApis(page, { weather: 'fail' });
    await page.reload();
    await expect(page.locator('[data-weather-for="2027-04-10"]')).toHaveText('天氣取得失敗');
  });

  test('超過 15 天不打天氣 API，維持說明文字', async ({ page }) => {
    let called = false;
    await page.route('**/api.open-meteo.com/**', (route) => { called = true; return route.abort(); });
    await page.route('**/api.exchangerate-api.com/**', (route) => route.fulfill({ json: { rates: { TWD: 0.0234 } } }));
    await page.clock.setFixedTime(BEFORE_TRIP);
    await page.goto(PAGE);
    await expect(page.locator('[data-weather-for="2027-04-10"]')).toHaveText('出發前 15 天更新');
    expect(called).toBe(false);
  });
});

test.describe('無障礙與版面', () => {
  test('沒有 console error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await open(page, DAY1_AFTERNOON);
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('所有按鈕與地圖連結高度至少 44px', async ({ page }) => {
    await open(page, DAY1_AFTERNOON);
    const small = await page.locator('#panel-1 button, #panel-1 .map-link, [role="tab"]').evaluateAll((els) =>
      els.map((el) => ({ text: el.textContent?.trim(), h: el.getBoundingClientRect().height })).filter((x) => x.h < 44));
    expect(small).toEqual([]);
  });

  test('320px 寬沒有水平溢出', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, DAY1_AFTERNOON);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('只有一個 h1，html 有 lang', async ({ page }) => {
    await open(page, BEFORE_TRIP);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant');
  });

  for (const [name, at] of [['總覽', BEFORE_TRIP], ['Day 1', DAY1_AFTERNOON]] as const) {
    test(`${name}：沒有 WCAG 2.1 AA 違規`, async ({ page }) => {
      await open(page, at);
      await page.waitForLoadState('networkidle');
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }
});
