// Chromeをリモート操作して、iPhoneサイズ(390x844)で画面を撮る
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const [,, chrome, url, outDir, ...shots] = process.argv; // shots: name|query#hash|height|script
const prof = path.join(outDir, 'prof-cdp');
const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9333', '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let ws;
  for (let i = 0; i < 40; i++) {
    try { const list = await (await fetch('http://127.0.0.1:9333/json')).json(); const p = list.find(x => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch (e) {}
    await sleep(250);
  }
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = {}; const logs = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); else if (m.method === 'Runtime.consoleAPICalled') logs.push('LOG ' + m.params.args.map(a => a.value ?? a.description).join(' ')); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  for (const s of shots) {
    const [name, q, h, script] = s.split('|');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: Number(h || 844), deviceScaleFactor: 1, mobile: true });
    await send('Page.navigate', { url: url + q });
    await sleep(900);
    if (script) { const expr = script.startsWith('@') ? fs.readFileSync(script.slice(1), 'utf8') : script; const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true }); if (r.result?.exceptionDetails) logs.push('EVAL ' + JSON.stringify(r.result.exceptionDetails.exception?.description)); await sleep(500); }
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, 'shot-' + name + '.png'), Buffer.from(r.result.data, 'base64'));
    console.log('shot', name);
  }
  console.log(logs.join('\n'));
  ws.close(); proc.kill();
  process.exit(0);
})().catch(e => { console.error(e); proc.kill(); process.exit(1); });
