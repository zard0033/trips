import { animate, inView, scroll } from 'motion';

// 釜山篇的動態：換天時山坡跟著橫移、站間階梯隨捲動畫出、蓋章落下。
export function initBusanMotion(root: HTMLElement): void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = [0.16, 1, 0.3, 1] as const;

  // 蓋章：先放大、帶點模糊，再壓下去
  root.addEventListener('trip:stamp', (event) => {
    const target = event.target as HTMLElement;
    const ink = target.querySelector<HTMLElement>('.stamp-ink');
    if (!ink || reduce) return;
    if ((event as CustomEvent<{ on: boolean }>).detail.on) {
      animate(ink,
        { scale: [1.8, 0.92, 1], rotate: [-28, -10, -12], opacity: [0, 1, 1], filter: ['blur(3px)', 'blur(0px)', 'blur(0px)'] },
        { duration: 0.42, times: [0, 0.7, 1], ease: 'easeOut' });
    } else {
      animate(ink, { opacity: [1, 0.35], scale: [1, 0.96] }, { duration: 0.2, ease });
    }
  });

  if (reduce) return;

  // 山坡隨左右滑動的進度往反方向挪，像在山路上換一層台階
  const track = root.querySelector<HTMLElement>('[data-panels]');
  const hill = root.querySelector<SVGElement>('[data-hill]');
  if (track && hill) {
    scroll(animate(hill, { x: [0, -64] }, { ease: 'linear' }), { container: track, axis: 'x' });
  }

  // 站與站之間的階梯線：進入畫面才往下畫
  for (const stair of root.querySelectorAll<HTMLElement>('[data-stair]')) {
    stair.style.transform = 'scaleY(0)';
    inView(stair, () => {
      animate(stair, { transform: ['scaleY(0)', 'scaleY(1)'] }, { duration: 0.7, ease });
    }, { amount: 0.6 });
  }

  // 換天時新的一天從台階上滑進來
  root.addEventListener('trip:tabchange', (event) => {
    const index = (event as CustomEvent<{ index: number }>).detail.index;
    const panel = root.querySelectorAll<HTMLElement>('[role="tabpanel"]')[index];
    const head = panel?.querySelector<HTMLElement>('.day-head, .board');
    if (head) animate(head, { opacity: [0.4, 1], y: [10, 0] }, { duration: 0.45, ease });
  });
}
