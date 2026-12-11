import type { CollectionEntry } from 'astro:content';

export type Trip = CollectionEntry<'trips'>['data'];
export type Day = Trip['days'][number];
export type Stop = Day['stops'][number];

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export interface DayLabel {
  day: string;
  weekday: string;
  monthDay: string;
}

/** 日期字串只當日曆日處理，不經過時區換算。 */
export function dayLabel(isoDate: string): DayLabel {
  const [y, m, d] = isoDate.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return { day: String(d), weekday, monthDay: `${m}/${d}` };
}

export interface CostSummary {
  /** 已知金額的加總；有任何一筆待補時仍只加已知的 */
  known: number;
  /** 還沒填金額的站數 */
  missing: number;
}

export function summarizeCosts(stops: readonly Stop[]): CostSummary {
  let known = 0;
  let missing = 0;
  for (const stop of stops) {
    if (typeof stop.cost === 'number') known += stop.cost;
    else missing += 1;
  }
  return { known, missing };
}

export function naverMapUrl(query: string): string {
  return `https://map.naver.com/p/search/${encodeURIComponent(query)}`;
}

export function googleMapsUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
