import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const time = z.string().regex(/^(\d{2}:\d{2}|早上|上午|中午|下午|傍晚|晚上)$/, '時間要寫 HH:MM 或 早上／上午／中午／下午／傍晚／晚上');
// 格式對、而且是真的日期（擋掉 2027-13-45）
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(
  (s) => { const d = new Date(`${s}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s); },
  '不是有效的日期',
);
const timezone = z.string().refine((tz) => {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
}, '不是有效的 IANA 時區（例如 Asia/Seoul）');

const stop = z.object({
  time,
  name: z.string().min(1),
  // main＝主景點、stop＝順路點、supply＝吃飯、寄行李這類補給
  kind: z.enum(['main', 'stop', 'supply']),
  note: z.string().optional(),
  booking: z.string().optional(),
  // 地圖搜尋字串（韓國用 Naver、日本用 Google），不放座標，避免捏造位置
  map: z.string().optional(),
  // 金額未知就不填；版面會顯示「待補」，總計不把空值當 0
  cost: z.number().nonnegative().nullable().optional(),
});

const trips = defineCollection({
  loader: glob({ pattern: '*/trip.json', base: './trips', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string(),
    start: isoDate,
    end: isoDate,
    timezone,
    location: z.object({ latitude: z.number(), longitude: z.number() }),
    currency: z.object({ code: z.string().length(3), symbol: z.string() }),
    flights: z.array(z.object({ label: z.string(), time: z.string(), detail: z.string() })),
    hotel: z.object({ name: z.string().nullable(), area: z.string(), note: z.string().optional() }),
    todos: z.array(z.object({ text: z.string(), when: z.string().nullable(), done: z.boolean() })),
    days: z.array(z.object({
      date: isoDate,
      // 那天主要待的地區，標題上第一眼看到
      area: z.string().min(1),
      title: z.string(),
      transit: z.string().nullable(),
      booking: z.string().nullable(),
      backup: z.string().nullable(),
      stops: z.array(stop).min(1),
    })).min(1),
    food: z.array(z.object({
      name: z.string(),
      area: z.string(),
      dish: z.string(),
      verdict: z.string(),
      source: z.enum(['PTT', 'Dcard', '攻略文']),
      url: z.string().url(),
    })),
  }).superRefine((trip, ctx) => {
    if (trip.start > trip.end) ctx.addIssue({ code: 'custom', path: ['end'], message: 'end 早於 start' });
    trip.days.forEach((day, i) => {
      if (day.date < trip.start || day.date > trip.end) {
        ctx.addIssue({ code: 'custom', path: ['days', i, 'date'], message: `${day.date} 不在 ${trip.start}–${trip.end} 之間` });
      }
      if (i > 0 && day.date <= trip.days[i - 1].date) {
        ctx.addIssue({ code: 'custom', path: ['days', i, 'date'], message: '日期要照順序且不重複' });
      }
      // 蓋章用「日期:站名」當 key，同一天的站名不能重複
      const names = day.stops.map((s) => s.name);
      if (new Set(names).size !== names.length) {
        ctx.addIssue({ code: 'custom', path: ['days', i, 'stops'], message: '同一天有重複的站名' });
      }
    });
  }),
});

export const collections = { trips };
