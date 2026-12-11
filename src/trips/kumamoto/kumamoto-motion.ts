import { animate } from 'motion';

const THEMES = ['aso', 'castle', 'kurokawa', 'eat'];

// 熊本篇：換天時整頁換成那天的主角，打卡的字壓下去。
export function initKumamotoMotion(root: HTMLElement): void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = [0.16, 1, 0.3, 1] as const;

  // 換主角是功能（跟減少動態無關），要在 return 之前掛上
  root.addEventListener('trip:tabchange', (event) => {
    const { index } = (event as CustomEvent<{ index: number }>).detail;
    const panel = root.querySelectorAll<HTMLElement>('[role="tabpanel"]')[index];
    const theme = panel?.dataset.theme;
    if (!theme || !THEMES.includes(theme)) throw new Error(`kumamoto：第 ${index} 個面板沒有合法的 data-theme`);
    root.dataset.theme = theme;
    if (!reduce) animate(panel, { opacity: [0.5, 1] }, { duration: 0.4, ease });
  });

  if (reduce) return;
  root.addEventListener('trip:stamp', (event) => {
    if (!(event as CustomEvent<{ on: boolean }>).detail.on) return;
    const ink = (event.target as HTMLElement).querySelector<HTMLElement>('.stamp-ink');
    if (ink) animate(ink, { scale: [1.7, 0.92, 1], opacity: [0, 1, 1] }, { duration: 0.4, ease });
  });
}
