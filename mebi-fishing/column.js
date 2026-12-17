import { lift, contains } from './reeling.js';

export const column = `<div id="column" hidden>
  <div class="glass">
    <div class="band"><b></b></div>
    <svg viewBox="0 0 36 24" aria-hidden="true">
      <path d="M3 4L11 9Q24 -3 34 12Q24 27 11 15L3 20Z" fill="#07314c" stroke="white" stroke-width="1.5"/>
      <circle cx="20" cy="12" r="3" fill="#fff791"/>
    </svg>
  </div>
  <div class="gauge"><div></div></div>
  <div class="readout"><strong></strong><b></b><span></span><em></em></div>
</div>`;
let state,
  pending = [],
  display,
  received,
  offline;
export function syncReel(next, now, sound) {
  if (!next || next.castId !== state?.castId || next.ready !== state.ready) {
    pending = [];
    display = null;
  } else if (next.returns > state.returns) sound(720);
  state = next;
  if (!state) return;
  received = now;
  offline = false;
  pending = pending.filter((e) => e.seq > state.ackSeq);
}
function estimate(now) {
  return state.tick + Math.max(0, Math.min(500, now - state.at)) * 0.06;
}
export function predictEdge(held, seq, now) {
  if (!state) return;
  const tick = now < state.ready ? 0 : Math.max(Math.floor(estimate(now)), (pending.at(-1)?.tick ?? -1) + 1);
  pending.push({ tick, held, seq });
  return tick;
}
export function drawColumn(el, now) {
  if (!state || !el || el.hidden || offline) return;
  const s = { ...state };
  const time = estimate(now);
  const next = Math.floor(time);
  let i = 0,
    j = 0;
  for (let tick = s.tick; tick <= next; tick++) {
    while (j < s.edges.length && s.edges[j].tick <= tick) s.held = s.edges[j++].held;
    while (i < pending.length && pending[i].tick <= tick) s.held = pending[i++].held;
    const from = s.y;
    lift(s, s.held);
    if (tick === next) s.y = from + (s.y - from) * (time - next);
  }
  s.f = Math.max(0.06, Math.min(0.94, s.f + s.vf * Math.min(0.15, (time - s.tick) / 60)));
  const mix = display ? 1 - Math.exp(-Math.max(0, now - display.now) / 38) : 1;
  if (display) {
    s.y = display.y + (s.y - display.y) * mix;
    s.f = display.f + (s.f - display.f) * mix;
  }
  display = { y: s.y, f: s.f, now };
  const inside = contains(s),
    prep = now < s.ready;
  const left = Math.ceil((s.until - Math.max(now, s.ready)) / 1000);
  const text = (selector, value) => {
    const node = el.querySelector(selector);
    if (node.textContent !== value) node.textContent = value;
  };
  el.style.setProperty('--band', s.H * 100 + '%');
  el.style.setProperty('--y', (1 - s.y) * 100 + '%');
  el.style.setProperty('--f', (1 - s.f) * 100 + '%');
  el.style.setProperty('--fill', Math.min(99.9, s.p) + '%');
  el.classList.toggle('outside', !inside);
  el.classList.toggle('danger', s.p < 20);
  el.classList.toggle('urgent', left <= 5);
  text('.band b', inside ? '✓' : s.f > s.y ? '↑' : '↓');
  text('.readout strong', Math.min(99, Math.floor(s.p)) + '%');
  text('.readout b', prep ? 'Chuẩn bị' : inside ? 'Đang bắt' : 'Cá thoát vùng');
  text('.readout span', prep ? Math.ceil((s.ready - now) / 100) / 10 + 's' : Math.max(0, left) + 's');
  offline = now - received >= 2500;
  text('.readout em', offline ? 'Đang nối lại…' : s.warning ? '↝ Sắp lao!' : s.p < 20 ? '⚠ Sắp mất cá' : '');
}
