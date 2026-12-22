import { acceleration, contains } from './reeling.js';
import { metrics } from './debug.js';
import { reelStatus, sampleReel } from './reel-client.js';

export const column = `<div id="column" hidden>
  <div class="glass" aria-hidden="true">
    <div class="rail"><div class="tension"></div></div>
    <div class="band"></div>
    <div class="swimmer"><i></i></div>
  </div>
  <div class="readout">
    <span></span>
    <svg class="gauge" viewBox="0 0 48 48" role="progressbar" aria-label="Tiến độ kéo cá">
      <circle cx="24" cy="24" r="21" fill="#092c46bd" stroke="#102b39be" stroke-width="5"/>
      <circle class="arc" cx="24" cy="24" r="21" fill="none" stroke-width="5" pathLength="100"
        stroke-dasharray="100" transform="rotate(-90 24 24)"/>
      <g fill="none" stroke="#fffde4" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="20" cy="14" r="2.5"/>
        <path d="M20 17v10a6 6 0 0 0 12 0v-6l-4 4"/>
      </g>
    </svg>
    <strong></strong>
    <em></em>
  </div>
</div>`;
let root, band, swimmer, tension, gauge, arc, labels, width;
export function drawColumn(el, now = performance.now()) {
  const status = reelStatus(now);
  if (!status || !el || el.hidden) {
    root = band = swimmer = tension = gauge = arc = labels = null;
    return;
  }
  const { state, readyAt, tick, pending, disconnected } = status;
  if (root !== el) {
    root = el;
    band = el.querySelector('.band');
    width = null;
    swimmer = el.querySelector('.swimmer');
    tension = el.querySelector('.tension');
    gauge = el.querySelector('.gauge');
    arc = gauge.querySelector('.arc');
    labels = Object.fromEntries(
      ['.readout strong', '.readout span', '.readout em'].map((k) => [
        k,
        el.querySelector(k),
      ]),
    );
  }
  if (width !== state.H) {
    width = state.H;
    band.style.width = width * 100 + '%';
  }
  const s = sampleReel(now);
  const inside = contains(s),
    prep = now < readyAt;
  const left = Math.ceil((45000 - Math.max(0, now - readyAt)) / 1000);
  const text = (selector, value) => {
    const node = labels[selector];
    if (node.textContent !== value) node.textContent = value;
  };
  // Percent translations are relative to each moving element's own width.
  band.style.transform = 'translate3d(' + (s.y / s.H - 0.5) * 100 + '%,0,0)';
  swimmer.style.transform = 'translate3d(' + (s.f - 0.5) * 100 + '%,0,0)';
  tension.style.transform = 'scaleX(' + s.f + ')';
  const progress = Math.max(0, Math.min(99, Math.floor(s.p)));
  if (gauge.getAttribute('aria-valuenow') !== String(progress)) {
    gauge.setAttribute('aria-valuenow', progress);
    arc.style.strokeDashoffset = 100 - progress;
  }
  metrics?.render(tick, pending, state.tick, s, inside, state.version >= 4 ? acceleration(s, s.held) : null);
  el.classList.toggle('outside', !inside);
  el.classList.toggle('danger', s.p < 20);
  el.classList.toggle('urgent', left <= 5);
  text('.readout strong', progress + '%');
  text('.readout span', prep ? Math.ceil((readyAt - now) / 100) / 10 + 's' : Math.max(0, left) + 's');
  text(
    '.readout em',
    disconnected ? 'Đang nối lại…' : prep ? 'Chuẩn bị' : state.warning ? '↝ Sắp lao!' :
      !inside ? (s.f > s.y ? 'Kéo sang phải →' : '← Kéo về trái') : s.p < 20 ? '⚠ Sắp mất cá' : '',
  );
}
