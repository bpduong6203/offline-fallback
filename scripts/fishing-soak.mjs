import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { config } from '../mebi-fishing/catalog.js';

// Runs in the isolated local browser test process. Shorten only the wait
// between reels, using the real input, room, bait and settlement paths.
export async function soak({ cdp, evaluate, until, wait }) {
  Object.assign(config, { flight: 20, wait: 70, jitter: 0, cooldown: 5 });
  const samples = [];
  const key = (code, type = 'keyDown') =>
    cdp('Input.dispatchKeyEvent', { type, code, key: code === 'Space' ? ' ' : code });
  const press = () => evaluate("document.querySelector('#action').click()");
  await key('F3');
  await key('F3', 'keyUp');
  for (let n = 1; n <= 50; n++) {
    await until("!document.querySelector('#action').disabled", 'ready');
    await press();
    await until("document.querySelector('#action').textContent==='GIẬT!'", 'bite ' + n);
    await press();
    await until("!!document.querySelector('.room.reeling')", 'reel ' + n);
    await wait(215);
    await key('Space');
    if (n === 1) {
      await wait(650);
      assert(await evaluate("document.querySelector('pre').textContent.includes('RAF loops 1')"));
      await writeFile(
        new URL('../dist/reel-metrics.png', import.meta.url),
        Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
      );
      await evaluate("window.dispatchEvent(new Event('blur'))");
      assert.equal(await evaluate("document.querySelector('#action').textContent"), 'Giữ sang phải');
    }
    await key('Space', 'keyUp');
    await evaluate("document.querySelector('[data-op=cancel]').click()");
    await until("!document.querySelector('.room.reeling')", 'end ' + n);
    if ([5, 25, 50].includes(n)) {
      await wait(180);
      await cdp('HeapProfiler.collectGarbage');
      const { nodes, jsEventListeners } = await cdp('Memory.getDOMCounters');
      const { usedSize } = await cdp('Runtime.getHeapUsage');
      samples.push({ casts: n, nodes, jsEventListeners, usedSize });
      console.log(samples.at(-1));
    }
  }
  assert.equal(await evaluate("document.querySelector('#action').textContent"), 'Mua mồi');
  assert(samples.at(-1).jsEventListeners <= samples[0].jsEventListeners + 2);
  assert(samples.at(-1).nodes <= samples[0].nodes + 15);
  console.log('50 reels OK');
}
