import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { localServer } from './local-server.mjs';
const app = localServer(() => '<p>Local games</p>');
await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
const profile = await mkdtemp(path.join(tmpdir(), 'battleship-check-'));
const chrome = spawn(
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  [
    '--headless',
    '--no-sandbox',
    '--disable-gpu',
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
      for (let i = 0; i < 120; i++) {
        if (await evaluate(expression)) return;
        await wait(100);
      }
      throw Error('Not ready: ' + label + '\n' + await evaluate('document.body.innerText'));
    }
    const click = async (selector) => {
      assert(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`), selector);
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
      await wait(130);
    };
    await cdp('Runtime.enable');
    await cdp('Page.enable');
    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 1366,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp('Page.navigate', { url: `http://127.0.0.1:${app.server.address().port}/mebi-battleship` });

    const op = (name) => click('[data-op="' + name + '"]');
    async function layouts(stage) {
      for (const [width, height] of [
        [1440, 900],
        [768, 1024],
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
        if (width === 360 || width === 1440)
          await writeFile(
            new URL(`../dist/naval-${stage}-${width}.png`, import.meta.url),
            Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
          );
      }
    }
    await until('document.querySelector("dialog")?.open', 'guide');
    await op('close');
    const seedWallet =
      "fetch('/api/merit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({delta:300,legacyImport:true})}).then(r=>r.json())";
    await evaluate(seedWallet);
    await layouts('home');
    await op('shop');
    await op('sample-skin2');
    await op('flip');
    await op('close');
    await op('effect');
    await op('ask-fx2');
    await op('close');
    await op('home');
    await evaluate(
      "document.querySelector('#level').value='0';document.querySelector('#rule').value='secret';document.querySelector('#rule').dispatchEvent(new Event('change'))",
    );
    await op('bot');
    await until('!!document.querySelector("#place")', 'placement');
    await op('clear');
    await op('ship-CARRIER');
    await click('[data-cell="42"]');
    await op('ship-CARRIER');
    const hull = "document.querySelector('#place .model')";
    const center = "document.querySelector('#place [data-cell=\"44\"]')";
    for (const angle of [90, 180, 270, 0]) {
      if (angle === 180) await cdp('Input.dispatchKeyEvent', {type:'keyDown',key:'r',code:'KeyR'});
      else await op('rotate');
      const transform = angle ? 'rotate(' + angle + ')' : '';
      await until(hull + ".querySelector('g').getAttribute('transform').endsWith(" + JSON.stringify(transform) + ")" +
        (angle ? '' : " && !" + hull + ".querySelector('g').getAttribute('transform')"), 'rotation ' + angle);
      const midpoint = await evaluate(`[${hull},${center}].map(el=>{
        const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]
      })`);
      assert.ok(midpoint[0].every((v,i)=>Math.abs(v-midpoint[1][i])<1),JSON.stringify(midpoint));
    }
    await op('random');
    await layouts('placing');
    await op('ready');
    await until("!!document.querySelector('#target .cell:enabled')", 'turn');
    await layouts('play');
    const quota = await evaluate("Number(document.querySelector('[data-op=fire]').textContent.match(/[0-9]+/)[0])");
    await click('#target [data-cell="99"]:enabled');
    for (let i = 1; i < quota; i++) await click('#target .cell:enabled:not(.aim)');
    await op('fire');
    await until("document.querySelectorAll('#target .cell:is(.MISS,.HIT,.SUNK)').length===" + quota, 'volley');
    await until("!!document.querySelector('#target .cell:enabled')", 'turn after volley');
    await cdp('Page.reload');
    await until("!!document.querySelector('[data-op=resume]')", 'resume');
    await op('resume');
    await op('giveup');
    await op('yes-giveup');
    await op('next');
    await op('leave');
    await op('yes-leave');
    await op('home');
    await op('past');
    await op('past-0');
    await layouts('result');
    await op('home');
    await evaluate(
      "document.querySelector('#rule').value='secret';document.querySelector('#format').value='1';document.querySelector('#format').dispatchEvent(new Event('change'))",
    );
    await op('create');
    await evaluate(
      "document.querySelector('#stake').value='100';document.querySelector('#stake').dispatchEvent(new Event('input'))",
    );
    assert.match(await evaluate("document.querySelector('#quote').textContent"), /20% \(40\).*160/);
    await op('host');
    await until('!!document.querySelector("[data-op=copy]")', 'room');
    const code = await evaluate('document.querySelector("h1").textContent');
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
      { url: 'http://127.0.0.1:' + app.server.address().port + '/mebi-battleship?room=' + code },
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
    await guest('close');
    await other(seedWallet);
    await guest('preview');
    assert.match(await other("document.querySelector('dialog').textContent"), /20% \(40\).*160/);
    await guest('join');
    await until("!!document.querySelector('#place')", 'both seats');
    const occupied = "Number(document.querySelector('#place .cell[draggable=true]').dataset.cell)";
    const hostCell = await evaluate(occupied);
    const guestCell = await other(occupied);
    await op('ready');
    await guest('ready');
    await until("!!document.querySelector('#target')", 'pvp');
    await wait(900);
    const shooter = (await evaluate("!!document.querySelector('#target .cell:enabled')")) ? evaluate : other;
    const hit = shooter === evaluate ? guestCell : hostCell;
    for (const i of [hit, ...[0, 1, 2, 3, 99].filter((n) => n !== hit).slice(-4)]) {
      await shooter('document.querySelector(\'#target [data-cell="' + i + '"]\').click()');
      await wait(60);
    }
    assert.equal(await shooter("document.querySelectorAll('.cell.aim').length"), 5);
    await shooter("document.querySelector('[data-op=fire]').click()");
    await until("document.querySelectorAll('.cell.MISS,.cell.HIT,.cell.SUNK').length===5", 'both views');
    await wait(900);
    assert.equal(await other("document.querySelectorAll('.cell.MISS,.cell.HIT,.cell.SUNK').length"), 5);
    assert.equal(await shooter("document.querySelector('.target h2').textContent"), 'Bạn được bắn tiếp');
    assert.equal(await shooter("document.querySelectorAll('#target .cell:enabled').length"), 95);
    assert.equal(await shooter("document.querySelectorAll('#target .aim').length"), 0);
    await guest('giveup');
    await guest('yes-giveup');
    await until("!!document.querySelector('[data-op=again]')", 'finished');
    assert.match(await evaluate('document.body.innerText'), /20% \(40\).*160/);
    await op('again');
    await guest('again');
    await until("!!document.querySelector('#place')", 'rematch');
    await call('Target.disposeBrowserContext', { browserContextId });
    browser.close();
    assert.deepEqual(errors, []);
    console.log('MebiBattleShip browser OK');
  }
} finally {
  socket?.close();
  chrome.kill();
  await app.close();
  await new Promise((r) => setTimeout(r, 300));
  const absolute = path.resolve(profile);
  if (
    absolute.startsWith(path.resolve(tmpdir()) + path.sep) &&
    path.basename(absolute).startsWith('battleship-check-')
  )
    await rm(absolute, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
