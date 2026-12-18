// Optional local instrumentation. One sample per rendered frame, no extra animation loop.
function createMetrics() {
  let panel,
    start = 0,
    frames = 0,
    firstTick = 0,
    lastTick = 0,
    corrections = 0;
  let rtt = 0,
    jitter = 0,
    error = 0,
    pending = 0,
    loops = 0,
    lastFrame = 0,
    latency = 0;
  const inputs = [],
    samples = [],
    reelFrames = [];
  function toggle() {
    if (panel) {
      panel.remove();
      panel = null;
      return;
    }
    panel = document.createElement('pre');
    panel.style.cssText =
      'position:fixed;pointer-events:none;top:4px;left:4px;z-index:2147483647;background:#031c2de6;color:#bfffe7;font:11px/1.4 monospace;padding:8px;border-radius:8px;margin:0';
    document.body.append(panel);
    start = frames = 0;
    samples.length = inputs.length = reelFrames.length = 0;
    panel.textContent = 'Fishing · F3';
  }
  if (new URLSearchParams(location.search).has('debugReel')) toggle();
  const intervals = [], paints = [];
  let previous = 0, report = 0;
  const p95 = list => [...list].sort((a,b) => a-b)[Math.ceil(list.length * 0.95)-1] || 0;
  return {
    scene(ms, paint, peers, renderer) {
      if (previous && ms - previous < 500) intervals.push(ms - previous);
      previous = ms;
      paints.push(paint);
      if (intervals.length > 150) intervals.shift();
      if (paints.length > 150) paints.shift();
      if (ms - report < 500) return;
      report = ms;
      window.fishingStats = { frameP95: p95(intervals), mainSceneP95: p95(paints), peers, renderer };
      if (panel && document.querySelector('#column:not([hidden])') === null)
        panel.textContent = 'Cảnh P95 ' + p95(intervals).toFixed(1) + ' ms · Luồng chính P95 ' +
          p95(paints).toFixed(2) + ' ms · P2P ' + peers;
    },
    toggle,
    running(value) {
      loops = Number(value);
    },
    input(now) {
      if (panel) inputs.push(now);
    },
    snapshot(ms, diff, count, corrected) {
      if (!panel) return;
      if (rtt) jitter += (Math.abs(ms - rtt) - jitter) / 8;
      rtt = ms;
      error = diff * 100;
      pending = count;
      if (corrected || diff > 0.15) corrections++;
    },
    render(tick, count, serverTick, sample, inside, acceleration) {
      if (!panel) return;
      const now = performance.now();
      if (!start || tick < lastTick || now - lastFrame > 500) {
        start = now;
        firstTick = tick;
        frames = 0;
        reelFrames.length = 0;
      }
      lastTick = tick;
      const dt = now - lastFrame;
      if (dt < 500) reelFrames.push(dt);
      if (reelFrames.length > 120) reelFrames.shift();
      lastFrame = now;
      pending = count;
      for (const t of inputs) {
        latency = now - t;
        samples.push(latency);
        if (samples.length > 120) samples.shift();
      }
      inputs.length = 0;
      const seconds = (now - start) / 1000;
      if (seconds >= 0.5) {
        panel.textContent = [
          'F3 · Render ' + Math.round(frames / seconds) + ' FPS · ' + dt.toFixed(1) + ' ms · P95 ' + p95(reelFrames).toFixed(1),
          'Physics ' + Math.round((tick - firstTick) / seconds) + ' Hz · Server step 20 Hz',
          'Tick local/server ' + tick + '/' + serverTick,
          'Input ' + latency.toFixed(1) + ' ms · P95 ' + p95(samples).toFixed(1) + ' ms',
          'RTT ' + Math.round(rtt) + ' ms · Jitter ' + Math.round(jitter) + ' ms · Pending ' + pending,
          'Bar y/v ' + sample.y.toFixed(3) + '/' + sample.v.toFixed(3) +
            ' · Fish y/v ' + sample.f.toFixed(3) + '/' + sample.vf.toFixed(3),
          'Acceleration ' + (acceleration?.toFixed(2) ?? 'legacy') + ' · Inside ' + inside,
          'Error ' + error.toFixed(2) + '% · Corrections ' + corrections,
          'RAF loops ' + loops + ' · React 0 (DOM)',
        ].join('\n');
        firstTick = tick;
        start = now;
        frames = 0;
      }
      frames++;
    },
  };
}
export const metrics =
  typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    ? createMetrics()
    : null;
