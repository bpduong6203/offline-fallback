import { paint, releaseCanvases } from './art.js';
import { column, drawColumn } from './column.js';
import { metrics } from './debug.js';
import { predictEdge, syncReel } from './reel-client.js';
import { reelBandHeight, reelConfig } from './reel-config.js';
import { createReelInput } from './reel-input.js';
import { initialReel } from './reeling.js';

// Local diagnostics only. This entry point does not start the room or wallet client.
export function mountReelLab(app, mode) {
  const background = mode === 'plain' ? '' : '<canvas aria-hidden="true"></canvas>';
  app.innerHTML = `<section class="room reeling${mode === 'plain' ? ' reel-lab-plain' : ''}"><div class="scene">${background}${column}</div>
    <div id="controls"><button id="action">Giữ sang phải</button><button id="restart">Thử lại</button></div>
    <p id="status">Thử trên máy · Giữ chuột, chạm hoặc Space · F3 xem chỉ số</p></section>`;
  const room = app.querySelector('.room');
  const track = app.querySelector('#column');
  const action = app.querySelector('#action');
  const restart = app.querySelector('#restart');
  track.hidden = false;
  let seq = 0, held = false, raf, start;
  const events = new AbortController();
  const listen = (target, name, handler) => target.addEventListener(name, handler, { signal: events.signal });
  function input(value) {
    if (held === value) return;
    held = value;
    action.textContent = held ? 'Nhả về trái' : 'Giữ sang phải';
    predictEdge(held, ++seq);
  }
  const controls = createReelInput(() => input(true), (active) => { if (!active) input(false); });
  function reset() {
    controls.reset();
    start = performance.now();
    const state = initialReel('F07', 3, reelBandHeight(0.24, reelConfig.version, 3), 48271, reelConfig.fps, reelConfig.version);
    syncReel(null);
    syncReel({ ...state, practice: mode, ready: 0, ackSeq: 0 }, 0, () => {}, start);
    const canvas = room.querySelector('canvas');
    if (canvas) paint(canvas, null, [0.5, 0.6], 0, { reduced: true });
  }
  listen(room, 'pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target === restart) return;
    e.preventDefault();
    controls.pointerDown(e, room);
  });
  listen(room, 'lostpointercapture', controls.pointerEnd);
  listen(window, 'pointerup', controls.pointerEnd);
  listen(window, 'pointercancel', controls.pointerEnd);
  listen(window, 'blur', controls.reset);
  listen(window, 'resize', () => {
    const canvas = room.querySelector('canvas');
    if (canvas) paint(canvas, null, [0.5, 0.6], 0, { reduced: true });
  });
  listen(document, 'visibilitychange', () => {
    controls.reset();
    if (!document.hidden) reset();
  });
  listen(document, 'keydown', e => {
    if (e.code === 'Space') {
      e.preventDefault();
      controls.keyDown(e);
    }
  });
  listen(document, 'keyup', e => { if (e.code === 'Space') controls.keyUp(); });
  listen(restart, 'click', reset);
  function draw(now) {
    raf = requestAnimationFrame(draw);
    if (now - start > 45000) reset();
    drawColumn(track, now);
  }
  function run() {
    reset();
    raf = requestAnimationFrame(draw);
    metrics.running(true);
  }
  listen(window, 'pagehide', e => {
    cancelAnimationFrame(raf);
    metrics.running(false);
    releaseCanvases();
    if (!e.persisted) events.abort();
  });
  listen(window, 'pageshow', e => { if (e.persisted) run(); });
  run();
}
