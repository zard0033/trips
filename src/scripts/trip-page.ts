// 每趟行程頁共用的行為：分頁與左右滑動、今天與下一站、蓋章、天氣、匯率。
// 視覺與動畫由各趟自己的腳本處理，這裡只發事件。

interface TripConfig {
  id: string;
  start: string;
  end: string;
  timezone: string;
  latitude: number;
  longitude: number;
  currency: string;
  currencySymbol: string;
}

function readConfig(root: HTMLElement): TripConfig {
  const d = root.dataset;
  const required = ['tripId', 'start', 'end', 'tz', 'lat', 'lon', 'currency', 'currencySymbol'] as const;
  for (const key of required) {
    if (!d[key]) throw new Error(`trip-page：缺少 data-${key}`);
  }
  return {
    id: d.tripId!,
    start: d.start!,
    end: d.end!,
    timezone: d.tz!,
    latitude: Number(d.lat),
    longitude: Number(d.lon),
    currency: d.currency!,
    currencySymbol: d.currencySymbol!,
  };
}

/** 目的地時區的今天（YYYY-MM-DD）與現在幾分（從 00:00 算起）。 */
export function localNow(timezone: string, now: Date = new Date()): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

// 文字時段到這個時間（分鐘）以前，都還算「這一站」
const SLOT_END: Record<string, number> = {
  早上: 9 * 60 + 30, 上午: 11 * 60 + 30, 中午: 13 * 60 + 30, 下午: 16 * 60 + 30, 傍晚: 18 * 60 + 30, 晚上: 21 * 60 + 30,
};

/** 這一站到幾點以前都還算「下一站」；HH:MM 給 30 分鐘緩衝。 */
function stopDeadline(time: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (m) return Number(m[1]) * 60 + Number(m[2]) + 30;
  return SLOT_END[time] ?? null;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setupTabs(root: HTMLElement): (index: number, opts?: { instant?: boolean; fromTab?: boolean }) => void {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const track = root.querySelector<HTMLElement>('[data-panels]');
  const panels = [...root.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  if (!track || tabs.length !== panels.length) throw new Error('trip-page：分頁與面板數量不一致');

  let active = -1;
  const sizeObserver = new ResizeObserver(() => syncHeight());

  function syncHeight() {
    if (active >= 0) track!.style.height = `${panels[active].offsetHeight}px`;
  }

  function markActive(index: number) {
    if (index === active) return;
    const previous = active;
    if (previous >= 0) sizeObserver.unobserve(panels[previous]);
    active = index;
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panels[i].toggleAttribute('inert', !on);
    });
    // 焦點在剛被藏起來的那天裡，就移到新的分頁，避免掉到 body
    if (previous >= 0 && panels[previous].contains(document.activeElement)) tabs[index].focus();
    track!.scrollTop = 0;
    root.dataset.activeTab = String(index);
    sizeObserver.observe(panels[index]);
    syncHeight();
    root.dispatchEvent(new CustomEvent('trip:tabchange', { detail: { index } }));
  }

  function goTo(index: number, { instant = false, fromTab = false } = {}) {
    const clamped = Math.max(0, Math.min(panels.length - 1, index));
    const behavior = instant || reducedMotion() ? 'auto' : 'smooth';
    track!.scrollTo({ left: clamped * track!.clientWidth, behavior });
    markActive(clamped);
    // 從上方的分頁換天時，如果已經捲過那一天的開頭，就回到開頭，不要停在新那天的中段
    if (fromTab && track!.getBoundingClientRect().top < 0) track!.scrollIntoView({ block: 'start', behavior });
  }

  tabs.forEach((tab, i) => tab.addEventListener('click', () => goTo(i, { fromTab: true })));
  root.querySelector('[role="tablist"]')?.addEventListener('keydown', (event) => {
    const e = event as KeyboardEvent;
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const last = panels.length - 1;
    const keys: Record<string, number> = {
      ArrowRight: active === last ? 0 : active + 1,
      ArrowLeft: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    goTo(keys[e.key], { fromTab: true });
    tabs[active].focus();
  });

  // 手指滑動停下來後，以停在哪一頁為準
  const settle = () => markActive(Math.round(track.scrollLeft / track.clientWidth));
  if ('onscrollend' in window) track.addEventListener('scrollend', settle);
  else {
    let timer = 0;
    track.addEventListener('scroll', () => { clearTimeout(timer); timer = window.setTimeout(settle, 120); });
  }
  // iOS 網址列收合也會觸發 resize；只有寬度真的變了才重新對齊
  let width = track.clientWidth;
  window.addEventListener('resize', () => {
    if (track.clientWidth === width) return;
    width = track.clientWidth;
    goTo(active, { instant: true });
  });

  return goTo;
}

/** 依目的地的現在時間標出今天與下一站、更新倒數。回傳今天是第幾個分頁（不在旅程內是 -1）。 */
function refreshNow(root: HTMLElement, cfg: TripConfig): number {
  const now = localNow(cfg.timezone);
  const panels = [...root.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  const index = panels.findIndex((p) => p.dataset.date === now.date);

  for (const el of root.querySelectorAll('[data-next]')) el.removeAttribute('data-next');
  if (index >= 0) {
    const stops = [...panels[index].querySelectorAll<HTMLElement>('[data-time]')];
    const next = stops.find((s) => {
      const deadline = stopDeadline(s.dataset.time ?? '');
      return deadline !== null && deadline >= now.minutes;
    });
    next?.setAttribute('data-next', '');
  }

  const countdown = root.querySelector<HTMLElement>('[data-countdown]');
  if (countdown) {
    const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
    if (now.date < cfg.start) countdown.textContent = `還有 ${days(now.date, cfg.start)} 天出發`;
    else if (now.date <= cfg.end) countdown.textContent = `今天是旅程第 ${days(cfg.start, now.date) + 1} 天`;
    else countdown.textContent = '旅程已結束';
  }
  return index;
}

function setupStamps(root: HTMLElement, cfg: TripConfig): void {
  const key = `trips:${cfg.id}:stamps`;
  // Safari 封鎖 Cookie 或部分 App 內建瀏覽器存取 localStorage 會丟錯；那時只記在這次的頁面裡
  let stamped = new Set<string>();
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(saved)) stamped = new Set(saved.filter((x): x is string => typeof x === 'string'));
  } catch (error) {
    console.error('讀取蓋章紀錄失敗，這次只存在頁面上', error);
  }
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify([...stamped]));
    } catch (error) {
      console.error('蓋章紀錄存不進 localStorage，重新整理後會消失', error);
    }
  };

  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-stamp-id]')) {
    const id = button.dataset.stampId!;
    button.setAttribute('aria-pressed', String(stamped.has(id)));
    button.addEventListener('click', () => {
      const on = !stamped.has(id);
      if (on) stamped.add(id); else stamped.delete(id);
      button.setAttribute('aria-pressed', String(on));
      save();
      button.dispatchEvent(new CustomEvent('trip:stamp', { bubbles: true, detail: { on } }));
    });
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${url} 回應 ${res.status}`);
  return res.json();
}

interface DailyForecast {
  time: string[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  precipitation_probability_max: (number | null)[];
}

async function setupWeather(root: HTMLElement, cfg: TripConfig): Promise<void> {
  const cells = [...root.querySelectorAll<HTMLElement>('[data-weather-for]')];
  if (cells.length === 0) return;
  const today = localNow(cfg.timezone).date;
  if (today > cfg.end) {
    for (const cell of cells) cell.textContent = '旅程已結束';
    return;
  }
  // Open-Meteo 免費版只給 15 天內的預報
  const horizon = localNow(cfg.timezone, new Date(Date.now() + 15 * 86_400_000)).date;
  const end = horizon < cfg.end ? horizon : cfg.end;
  if (end < cfg.start) return;
  const start = today > cfg.start ? today : cfg.start;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${cfg.latitude}&longitude=${cfg.longitude}`
    + '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    + `&timezone=${encodeURIComponent(cfg.timezone)}&start_date=${start}&end_date=${end}`;
  try {
    const data = await fetchJson(url) as { daily?: DailyForecast };
    if (!data.daily || !Array.isArray(data.daily.time)) throw new Error('Open-Meteo 回應缺少 daily');
    const { time, temperature_2m_max: hi, temperature_2m_min: lo, precipitation_probability_max: rain } = data.daily;
    for (const cell of cells) {
      const i = time.indexOf(cell.dataset.weatherFor!);
      if (i < 0) continue;
      if (hi[i] == null || lo[i] == null) {
        cell.textContent = '無預報';
        continue;
      }
      const rainText = rain[i] == null ? '' : `　降雨 ${rain[i]}%`;
      cell.textContent = `${Math.round(hi[i]!)}°／${Math.round(lo[i]!)}°${rainText}`;
    }
  } catch (error) {
    for (const cell of cells) cell.textContent = '天氣取得失敗';
    console.error(error);
  }
}

async function setupExchange(root: HTMLElement, cfg: TripConfig): Promise<void> {
  const rateEl = root.querySelector<HTMLElement>('[data-fx]');
  if (!rateEl) return;
  try {
    const data = await fetchJson(`https://api.exchangerate-api.com/v4/latest/${cfg.currency}`) as { rates?: Record<string, number> };
    const twd = data.rates?.TWD;
    if (typeof twd !== 'number' || !(twd > 0)) throw new Error('匯率回應缺少 TWD');
    rateEl.textContent = `${cfg.currencySymbol}1,000 ≈ NT$${(twd * 1000).toFixed(1)}`;
  } catch (error) {
    rateEl.textContent = '匯率取得失敗';
    console.error(error);
  }
}

export function initTripPage(root: HTMLElement): void {
  const cfg = readConfig(root);
  void setupWeather(root, cfg);
  void setupExchange(root, cfg);

  const goTo = setupTabs(root);
  let todayTab = refreshNow(root, cfg);
  goTo(todayTab >= 0 ? todayTab : 0, { instant: true });
  setupStamps(root, cfg);

  // 頁面一直開著（iOS 會把背景分頁留在記憶體）時，回到前景或每分鐘重算；日期換了才換分頁
  const refresh = () => {
    const index = refreshNow(root, cfg);
    if (index !== todayTab) {
      todayTab = index;
      if (index >= 0) goTo(index, { instant: true });
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) refresh(); });
  window.setInterval(refresh, 60_000);
}
