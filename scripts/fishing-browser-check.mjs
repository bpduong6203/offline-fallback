import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { localServer } from './local-server.mjs';
const argValue = name => process.argv.find(arg => arg.startsWith(name + '='))?.split('=')[1];
const rtt = Number(argValue('--rtt') ?? 0);
const players = Number(argValue('--players') ?? 4);
assert([0, 50, 100, 150, 200].includes(rtt));
assert([2, 4].includes(players));
const app = localServer(() => '<p>Local games</p>');
await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
const profile = await mkdtemp(path.join(tmpdir(), 'fishing-check-'));
const chrome = spawn(
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  [
    '--headless',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    ...(process.argv.includes('--gpu') ? [] : ['--disable-gpu']),
    '--no-first-run',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] },
);
let socket;
const errors = [];
try {
  work: {
    const endpoint = await new Promise((resolve, reject) => {
      let text = '';
      const t = setTimeout(() => reject(Error('Chrome startup timeout')), 15000);
      chrome.on('error', reject);
      chrome.stderr.on('data', (d) => {
        text += d;
        const m = text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          clearTimeout(t);
          resolve(m[1]);
        }
      });
    });
    const pages = await fetch(`http://127.0.0.1:${new URL(endpoint).port}/json`).then((r) => r.json());
    socket = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => socket.addEventListener('open', r, { once: true }));
    let seq = 0;
    const pending = new Map();
    socket.addEventListener('message', (event) => {
      const m = JSON.parse(event.data);
      if (m.id) {
        const p = pending.get(m.id);
        if (!p) return;
        pending.delete(m.id);
        if (m.error) p.reject(m.error);
        else p.resolve(m.result);
      }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails);
    });
    const cdp = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++seq,
          t = setTimeout(() => reject(Error('CDP timeout: ' + method)), 10000);
        pending.set(id, {
          resolve: (r) => {
            clearTimeout(t);
            resolve(r);
          },
          reject: (e) => {
            clearTimeout(t);
            reject(e);
          },
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    const evaluate = async (expression) => {
      const out = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (out.exceptionDetails) throw Error(JSON.stringify(out.exceptionDetails));
      return out.result.value;
    };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    async function until(expression, label) {
      for (let i = 0; i < (label.startsWith('bite') ? 240 : 120); i++) {
        if (await evaluate(expression)) return;
        await wait(100);
      }
      throw Error('Not ready: ' + label + '\n' + (await evaluate('document.body.innerText')));
    }
    const click = async (selector) => {
      assert(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`), selector);
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
      await wait(130);
    };
    await cdp('Runtime.enable');
    await cdp('Page.enable');
    const fallbackRender = process.argv.includes('--main-render');
    if (fallbackRender) await cdp('Page.addScriptToEvaluateOnNewDocument', {
      source: 'HTMLCanvasElement.prototype.transferControlToOffscreen = undefined;',
    });
    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 1366,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp('Page.navigate', { url: `http://127.0.0.1:${app.server.address().port}/mebi-fishing` });

    const op = (name) => click('[data-op="' + name + '"]');
    if (process.argv.includes('--lab')) {
      for (const mode of ['local', 'still', 'plain']) {
        await cdp('Page.navigate', { url: `http://127.0.0.1:${app.server.address().port}/mebi-fishing?reelLab=${mode}` });
        await until("document.querySelector('#status')?.textContent.includes('Thử trên máy')", mode);
        assert.equal(await evaluate("document.querySelectorAll('canvas').length"), mode === 'plain' ? 0 : 1);
        const start = await evaluate("document.querySelector('.band').style.transform");
        await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space' });
        await until(`document.querySelector('.band').style.transform !== ${JSON.stringify(start)}`, 'lab movement');
        await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space' });
        assert(await evaluate("!performance.getEntriesByType('resource').some(x=>x.name.includes('mebi-fishing/api'))"));
      }
      console.log('Fishing local lab OK');
      break work;
    }
    async function layouts(stage) {
      for (const [width, height] of [
        [1440, 900],
        [768, 1024],
        [844, 390],
        [390, 844],
        [360, 800],
      ]) {
        await cdp('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: width < 500,
        });
        await wait(70);
        assert(await evaluate('document.documentElement.scrollWidth<=innerWidth'), stage + width);
        if (stage === 'reel')
          assert(
            await evaluate(`['#column','.glass','.gauge','#action'].every(sel=>{
          const r=document.querySelector(sel).getBoundingClientRect();
          return (sel==='#action' ? r.height>=56 : r.width>=(sel==='.gauge'?36:200) && r.height>0) && r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth
        })`),
            'column ' + width,
          );
        if (width === 360 || width === 1440 || (stage === 'reel' && width === 844))
          await writeFile(
            new URL(`../dist/fishing-${stage}-${width}.png`, import.meta.url),
            Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
          );
      }
    }

    await until("!!document.querySelector('[data-op=solo]')", 'port');
    await until(`window.fishingStats?.renderer === '${fallbackRender ? 'main' : 'worker'}'`, 'lake renderer');
    await layouts('port');
    await op('solo');
    await until("!!document.querySelector('#action')", 'solo');
    await layouts('room');
    await op('skip');
    const action = () => evaluate("document.querySelector('#action').textContent");
    if (process.argv.includes('--soak')) {
      const { soak } = await import('./fishing-soak.mjs');
      await soak({ cdp, evaluate, until, wait });
      assert.deepEqual(errors, []);
      break work;
    }
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
    const { x, y } = await evaluate(
      "(()=>{const r=document.querySelector('#action').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()",
    );
    assert(y < 800);
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await until("document.querySelector('#action').textContent==='GIẬT!'", 'bite');
    const space = (type) => cdp('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space' });
    await space('keyDown');
    await until("document.querySelector('#action').textContent==='Giữ sang phải'", 'hook');
    await space('keyUp');
    await layouts('reel');
    // Force older polls to arrive after input acknowledgements during the solo reel.
    await evaluate(`(()=>{
      const original = window.fetch;
      window.restoreFetch = () => { window.fetch = original; };
      window.latePolls = 0;
      let ordinal = 0;
      window.fetch = async (url, options) => {
        if (!options?.body || !String(url).includes('mebi-fishing/api')) return original(url, options);
        const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
        const poll = JSON.parse(options.body).op === 'poll';
        const jitter = ${rtt} ? (ordinal++ % 3) * 10 : 0;
        if (${rtt}) await delay(${rtt}/2 + jitter);
        const response = await original(url, options);
        if (poll) window.latePolls++;
        await delay(${rtt} ? ${rtt}/2 + jitter + (poll ? 80 : 0) : poll ? 150 : 50);
        return response;
      };
    })()`);
    // Overlap the first touch with an actual delayed poll even on fast machines.
    await until('window.latePolls > 0', 'delayed poll');
    const pos = { x: 18, y: 110 };
    assert.equal(await evaluate('document.elementFromPoint(18,110).id'), 'water');
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pos] });
    assert.equal(await action(), 'Nhả về trái');
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await until("document.querySelector('#action').textContent==='Giữ sang phải'", 'touch release');
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...pos, button: 'left', clickCount: 1 });
    await until("document.querySelector('#action').textContent==='Nhả về trái'", 'mouse');
    await cdp('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: 1,
      y: 1,
      button: 'left',
      clickCount: 1,
    });
    assert.equal(await action(), 'Giữ sang phải');
    // Drive only visible controls using the observed band and fish centres.
    await evaluate(`(()=>{
      const band=document.querySelector('.band'), frames=[], delays=[];
      let start, last, rectReads=0;
      const rect=HTMLCanvasElement.prototype.getBoundingClientRect;
      HTMLCanvasElement.prototype.getBoundingClientRect=function(){rectReads++;return rect.call(this)};
      const input=e=>{if(e.code==='Space')start=performance.now()};
      const observer=new MutationObserver(()=>{
        if(start!==undefined){delays.push(performance.now()-start);start=undefined}
      });
      observer.observe(band,{attributes:true,attributeFilter:['style']});
      for(const type of ['keydown','keyup'])document.addEventListener(type,input,true);
      function frame(ms){
        if(document.querySelector('#column').hidden)return;
        if(last)frames.push(ms-last);
        last=ms;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      window.measureReel=()=>{
        observer.disconnect();
        for(const type of ['keydown','keyup'])document.removeEventListener(type,input,true);
        HTMLCanvasElement.prototype.getBoundingClientRect=rect;
        const p95=a=>+a.sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1]?.toFixed(2);
        return {frames:frames.length,fps:+(frames.length*1000/frames.reduce((a,b)=>a+b,0)).toFixed(1),
          frameP95:p95(frames),inputs:delays.length,inputToStyleP95:p95(delays),rectReads};
      };
    })()`);
    let down = false,
      prev = 0.28,
      prevTime = Date.now();
    for (let i = 0; i < 350; i++) {
      const view = await evaluate(`(()=>{const c=document.querySelector('#column');
        if(c.hidden)return null;
        const glass=c.querySelector('.glass').getBoundingClientRect();
        return ['.band','.swimmer i'].map(k=>{
          const rect=c.querySelector(k).getBoundingClientRect();
          return (rect.left+rect.width/2-glass.left)/glass.width;
        })})()`);
      if (!view) break;
      const now = Date.now(),
        speed = ((view[0] - prev) * 1000) / Math.max(1, now - prevTime);
      const next = view[0] + speed * 0.19 < view[1];
      if (next !== down) await space(next ? 'keyDown' : 'keyUp');
      down = next;
      prev = view[0];
      prevTime = now;
      await wait(50);
    }
    await space('keyUp');
    const reelMetrics = await evaluate('measureReel()');
    console.log('Reel metrics, base RTT', rtt, reelMetrics);
    assert(reelMetrics.inputToStyleP95 < 33, 'input-to-style P95 must remain below 33 ms');
    await until("!!document.querySelector('#result img')", 'catch');
    await evaluate('window.restoreFetch()');
    assert(await evaluate('window.latePolls > 0'));
    const earned = await evaluate("document.querySelector('#wallet').textContent");
    const perfectBonus = await evaluate("document.querySelector('#result .perfect')?.textContent.includes('×2 Công Đức') === true");
    const ordinaryRewards = [8, 16, 24, 32, 40, 64, 96];
    assert(ordinaryRewards.some(reward => earned === '● ' + reward * (perfectBonus ? 2 : 1) + ' Công Đức'));
    assert.match(await evaluate("document.querySelector('#bait').textContent"), /49/);
    await click('#result button');
    await until("document.querySelector('#aquarium-water')?.width >= 640 && !!document.querySelector('.tank-species button')", 'aquarium');
    await op('close');
    await op('shop');
    assert.match(await evaluate("document.querySelector('dialog').innerText"), /Thường 100%/);
    await op('buy:BAIT:0:1');
    await op('pay');
    await op('choose:0');
    await op('book');
    assert.match(await evaluate("document.querySelector('dialog h2').textContent"), /1\/90/);
    await click('.shine-guide summary');
    assert.match(await evaluate("document.querySelector('.shine-guide').textContent"), /18,5%/);
    await layouts('shine');
    assert.equal(
      await evaluate("new Set([...document.querySelectorAll('.shine-guide img')].map(i=>i.src)).size"),
      6,
    );
    assert.equal(await evaluate("document.querySelectorAll('dialog article').length"), 15);
    assert.equal(await evaluate("document.querySelectorAll('dialog article [data-op=rods]').length"), 10);
    await click('dialog article [data-op=rods]');
    assert.match(await evaluate("document.querySelector('dialog').innerText"), /Huyền thoại \(cấp 10\)/);
    await layouts('rods');
    assert.match(await evaluate("document.querySelector('dialog').textContent"), /Lấp lánh \+1% · Tổng 19,5%/);
    await op('try:3');
    assert.match(await evaluate("document.querySelector('dialog').textContent"), /Lấp lánh \+0,2% · Tổng 18,7%/);
    await wait(200);
    await op('close');
    await op('leave');
    await op('exit');
    await op('home');
    await op('create');
    await evaluate(`document.querySelector('#size').value = '${players - 1}'`);
    await op('host');
    await until("!!document.querySelector('#roomTitle b')", 'create');
    const code = await evaluate("document.querySelector('#roomTitle b').textContent.slice(-6)");
    const browser = new WebSocket(endpoint);
    await new Promise((resolve) => browser.addEventListener('open', resolve, { once: true }));
    function call(method, params = {}, sessionId) {
      return new Promise((resolve, reject) => {
        const id = ++seq;
        const timer = setTimeout(() => reject(Error(method)), 10000);
        const handler = (event) => {
          const data = JSON.parse(event.data);
          if (data.id !== id) return;
          clearTimeout(timer);
          browser.removeEventListener('message', handler);
          if (data.error) reject(Error(data.error.message));
          else resolve(data.result);
        };
        browser.addEventListener('message', handler);
        browser.send(JSON.stringify({ method, id, params, sessionId }));
      });
    }

    const guests = [];
    for (let i = 0; i < players - 1; i++) {
      const { browserContextId } = await call('Target.createBrowserContext', { disposeOnDetach: true });
      const { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
      const other = async (expression) => {
        const out = await call(
          'Runtime.evaluate',
          { expression, returnByValue: true, awaitPromise: true },
          sessionId,
        );
        if (out.exceptionDetails) throw Error(out.exceptionDetails.exception.description);
        return out.result.value;
      };
      await call(
        'Page.navigate',
        { url: 'http://127.0.0.1:' + app.server.address().port + '/mebi-fishing?room=' + code },
        sessionId,
      );
      async function guest(name) {
        const selector = JSON.stringify('[data-op="' + name + '"]');
        for (let i = 0; i < 100; i++) {
          if (await other('!!document.querySelector(' + selector + ')')) {
            await other('document.querySelector(' + selector + ').click()');
            await wait(160);
            return;
          }
          await wait(80);
        }
        throw Error('Guest: ' + name);
      }

      await guest('join');
      guests.push({ browserContextId, other });
    }
    await until(`document.querySelectorAll('#players button').length===${players}`, 'all seats');
    await layouts('group');
    if (process.argv.includes('--peers')) {
      const { gpu } = await call('SystemInfo.getInfo');
      console.log('Graphics', gpu.featureStatus, gpu.auxAttributes?.glRenderer);
      await cdp('Performance.enable');
      const cpu = async () => (await cdp('Performance.getMetrics')).metrics.find(x => x.name === 'TaskDuration').value;
      const clients = [evaluate, ...guests.map(x => x.other)];
      const all = expression => Promise.all(clients.map(run => run(expression)));
      async function sample(label) {
        const start = await cpu();
        await all('performance.clearResourceTimings()');
        await wait(6500);
        const rows = await all(`(() => {
          const calls = performance.getEntriesByType('resource').filter(x => x.name.endsWith('/mebi-fishing/api'));
          return { ...window.fishingStats, calls: calls.length, bytes: calls.reduce((s,x)=>s+x.decodedBodySize,0) };
        })()`);
        console.log(label, 'host task ms', Math.round((await cpu() - start) * 1000), rows);
        return rows.reduce((s,x) => s+x.calls, 0);
      }
      const before = await sample('HTTP');
      await all("document.querySelector('.room [data-op=settings]').click()");
      await all("document.querySelector('#direct').click();document.querySelector('[data-op=prefs]').click()");
      for (let i = 0; i < 100; i++) {
        if ((await all('window.fishingStats.peers')).every(n => n === players - 1)) break;
        await wait(250);
      }
      assert.deepEqual(await all('window.fishingStats.peers'), Array(players).fill(players - 1));
      assert(await sample('P2P') < before * 0.75);
      await all("document.querySelector('.room [data-op=settings]').click()");
      await all("document.querySelector('#smooth').click();document.querySelector('[data-op=prefs]').click()");
      await sample('P2P smooth');
      for (const expected of [0, players - 1]) {
        await click('.room [data-op=settings]');
        await click('#direct');
        await op('prefs');
        await until('window.fishingStats.peers === ' + expected, 'peer reconnect');
      }
    }
    await Promise.all(
      [evaluate, ...guests.map((x) => x.other)].map((run) =>
        run("document.querySelector('#action').click()"),
      ),
    );
    await wait(1200);
    for (const run of [evaluate, ...guests.map((x) => x.other)])
      assert.match(await run("document.querySelector('#action').textContent"), /Thu cần/);
    await Promise.all(
      [evaluate, ...guests.map((x) => x.other)].map(async (run) => {
        for (let i = 0; i < 265; i++) {
          if (await run("document.querySelector('#action').textContent==='GIẬT!'")) {
            // Bite times depend on distance. Keep early reels alive while the
            // other players are still waiting, using only the visible controls.
            await run(`(() => {
              document.querySelector('#action').click();
              let held = false, prev = 0.28, last = performance.now();
              const key = down => document.body.dispatchEvent(new KeyboardEvent(
                down ? 'keydown' : 'keyup', { code: 'Space', bubbles: true }));
              const timer = setInterval(() => {
                const c = document.querySelector('#column');
                if (!c || c.hidden) return;
                const glass = c.querySelector('.glass').getBoundingClientRect();
                const center = selector => {
                  const box = c.querySelector(selector).getBoundingClientRect();
                  return (box.left + box.width / 2 - glass.left) / glass.width;
                };
                const now = performance.now(), x = center('.band'), fish = center('.swimmer i');
                const speed = 1000 * (x - prev) / Math.max(1, now - last);
                const progress = +c.querySelector('.gauge').getAttribute('aria-valuenow');
                const aim = progress > 65 ? (fish > 0.5 ? 0 : 1) : fish;
                const next = x + speed * 0.19 < aim;
                if (held !== next) key(next);
                held = next;
                prev = x;
                last = now;
              }, 50);
              window.releaseReel = () => { clearInterval(timer); if (held) key(false); };
            })()`);
            return;
          }
          await wait(90);
        }
        throw Error('Missed multiplayer bite');
      }),
    );
    await wait(350);
    for (const run of [evaluate, ...guests.map((x) => x.other)]) await run("window.releaseReel()");
    for (const run of [evaluate, ...guests.map((x) => x.other)])
      assert(await run("document.querySelectorAll('#column:not([hidden])').length===1"));
    await evaluate("window.activeReelColumn = document.querySelector('#column')");
    await space('keyDown');
    await until("document.querySelector('#action').textContent==='Nhả về trái'", 'multiplayer hold');
    const departing = guests[0].other;
    await departing("document.querySelector('[data-op=leave]').click()");
    await departing("document.querySelector('[data-op=exit]').click()");
    for (let i = 0; i < 40; i++) {
      if (await departing("!document.querySelector('.room')")) break;
      await wait(50);
    }
    assert(await departing("!document.querySelector('.room')"));
    assert(await evaluate("window.activeReelColumn === document.querySelector('#column:not([hidden])')"));
    assert.equal(await action(), 'Nhả về trái');
    await space('keyUp');
    await until("document.querySelector('#action').textContent==='Giữ sang phải'", 'multiplayer release');
    for (const guest of guests)
      await call('Target.disposeBrowserContext', { browserContextId: guest.browserContextId });
    browser.close();
    assert.deepEqual(errors, []);
    console.log('Mebi Fishing browser OK');
  }
} finally {
  socket?.close();
  chrome.kill();
  await app.close();
  await new Promise((r) => setTimeout(r, 300));
  const absolute = path.resolve(profile);
  if (
    absolute.startsWith(path.resolve(tmpdir()) + path.sep) &&
    path.basename(absolute).startsWith('fishing-check-')
  )
    await rm(absolute, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
