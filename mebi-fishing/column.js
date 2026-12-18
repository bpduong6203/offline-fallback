import { acceleration, contains } from './reeling.js';
import { metrics } from './debug.js';
import { reelStatus, sampleReel } from './reel-client.js';

export const column = `<div id="column" hidden>
  <div class="glass">
    <div class="band"><b></b></div>
    <div class="swimmer"><svg viewBox="0 0 36 24" aria-hidden="true">
      <path d="M3 4L11 9Q24 -3 34 12Q24 27 11 15L3 20Z" fill="#07314c" stroke="white" stroke-width="1.5"/>
      <circle cx="20" cy="12" r="3" fill="#fff791"/>
    </svg></div>
  </div>
  <div class="gauge"><div></div></div>
  <div class="readout"><strong></strong><b></b><span></span><em></em></div>
</div>`;
let root,
  band,
  swimmer,
  gauge,
  labels,
  trackObserver,
  trackHeight = 0;
function unbindTrack() {
  trackObserver?.disconnect();
  trackHeight = 0;
  root = band = swimmer = gauge = labels = null;
}
export function drawColumn(el, now = performance.now()) {
  const status = reelStatus(now);
  if (!status || !el || el.hidden) {
    if (root) unbindTrack();
    return;
  }
  const { state, readyAt, tick, pending, disconnected } = status;
  if (root !== el) {
    unbindTrack();
    root = el;
    trackObserver ??= new ResizeObserver(([entry]) => {
      if (root?.contains(entry.target)) trackHeight = entry.contentRect.height;
    });
    trackObserver.observe(el.querySelector('.glass'));
    band = el.querySelector('.band');
    band.style.height = state.H * 100 + '%';
    swimmer = el.querySelector('.swimmer');
    gauge = el.querySelector('.gauge div');
    labels = Object.fromEntries(
      ['.band b', '.readout strong', '.readout b', '.readout span', '.readout em'].map((k) => [
        k,
        el.querySelector(k),
      ]),
    );
  }
  const s = sampleReel(now);
  const inside = contains(s),
    prep = now < readyAt;
  const left = Math.ceil((45000 - Math.max(0, now - readyAt)) / 1000);
  const text = (selector, value) => {
    const node = labels[selector];
    if (node.textContent !== value) node.textContent = value;
  };
  const y = 1 - s.y - s.H / 2,
    f = 0.5 - s.f;
  band.style.transform =
    'translate3d(0,' + (trackHeight ? y * trackHeight + 'px' : (y / s.H) * 100 + '%') + ',0)';
  swimmer.style.transform = 'translate3d(0,' + (trackHeight ? f * trackHeight + 'px' : f * 100 + '%') + ',0)';
  gauge.style.transform = 'scaleY(' + Math.min(0.999, s.p / 100) + ')';
  metrics?.render(tick, pending, state.tick, s, inside, state.version >= 4 ? acceleration(s, s.held) : null);
  el.classList.toggle('outside', !inside);
  el.classList.toggle('danger', s.p < 20);
  el.classList.toggle('urgent', left <= 5);
  text('.band b', inside ? '✓' : s.f > s.y ? '↑' : '↓');
  text('.readout strong', Math.min(99, Math.floor(s.p)) + '%');
  text('.readout b', prep ? 'Chuẩn bị' : inside ? 'Đang bắt' : 'Cá thoát vùng');
  text('.readout span', prep ? Math.ceil((readyAt - now) / 100) / 10 + 's' : Math.max(0, left) + 's');
  text(
    '.readout em',
    disconnected ? 'Đang nối lại…' : state.warning ? '↝ Sắp lao!' : s.p < 20 ? '⚠ Sắp mất cá' : '',
  );
}
