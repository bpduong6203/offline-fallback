import { dimensions, paintScene } from './art.js';
import { getAtlas } from './pond-art.js';

export function createLake() {
  let worker, transferred, busy = false;
  let useWorker = typeof Worker === 'function' &&
    typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function';
  let frozen;

  function fallback() {
    stop();
    useWorker = false;
    if (transferred?.isConnected) {
      // A transferred canvas cannot be used for local drawing again.
      const replacement = transferred.cloneNode();
      replacement.onclick = transferred.onclick;
      transferred.replaceWith(replacement);
    }
    transferred = null;
    frozen = null;
  }

  function stop() {
    worker?.terminate();
    worker = null;
    busy = false;
  }

  function draw(canvas, room, point, now, settings, peers, reeling) {
    if (busy) return;
    const size = dimensions(canvas);
    const ratio = Math.min(reeling ? 1.25 : 2, devicePixelRatio);
    // Limit fallback scene updates independently from the high-frequency reel UI.
    const freeze = reeling && (!useWorker || settings.reduced);
    if (freeze && frozen?.canvas === canvas && frozen.size === size && frozen.ratio === ratio &&
        (settings.reduced || now - frozen.now < 80)) return;

    if (useWorker) {
      try {
        if (!worker) {
          const url = URL.createObjectURL(new Blob([FISHING_LAKE_WORKER], { type: 'text/javascript' }));
          try {
            worker = new Worker(url, { name: 'mebi-fishing-lake' });
          } finally {
            URL.revokeObjectURL(url);
          }
          worker.onmessage = () => { busy = false; };
          worker.onerror = fallback;
          worker.onmessageerror = fallback;
          const destination = worker;
          if (getAtlas() && typeof createImageBitmap === 'function') {
            createImageBitmap(getAtlas()).then((atlas) => {
              if (destination === worker) destination.postMessage({ atlas }, [atlas]);
              else atlas.close();
            }).catch(() => {
              // Keep the animated vector fish when bitmap transfer is unavailable.
            });
          }
        }
        let surface;
        if (transferred !== canvas) {
          surface = canvas.transferControlToOffscreen();
          transferred = canvas;
        }
        const scene = room && {
          me: room.me,
          zone: room.zone,
          school: room.school,
          event: !!room.event,
          task: room.task,
          people: room.people.map(player => {
            const { key, name, frame, away, phase, skin, point, landing, track, water, hooked, held, direction, bob, dash, result, signal } =
              peers.display(player, now);
            return { key, name, frame, away, phase, skin, point, landing, track, water, hooked, held, direction, bob, dash, result, signal };
          }),
        };
        busy = true;
        worker.postMessage({ canvas: surface, size, ratio, room: scene, point, now, settings }, surface ? [surface] : []);
      } catch {
        fallback();
        return;
      }
    } else {
      paintScene(canvas, size, ratio, room, point, now, settings, false, peers);
    }
    frozen = freeze ? { canvas, size, ratio, now } : null;
    return useWorker ? 'worker' : 'main';
  }

  return { draw, stop };
}
