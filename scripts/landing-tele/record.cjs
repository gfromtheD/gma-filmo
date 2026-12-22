/**
 * Graba la portada fotograma a fotograma con un reloj virtual: performance.now, Date.now, requestAnimationFrame,
 * setTimeout y setInterval pasan por un reloj propio. Mientras carga, el reloj va en tiempo real; después se avanza
 * exactamente 1/FPS por fotograma y se hace una captura, así el vídeo sale fluido aunque capturar sea lento.
 * Uso: node record.cjs <ruta-del-repo> <carpeta-de-fotogramas> [segundos]
 */
const path = require("path");
const fs = require("fs");
const [repo, out, secondsArg] = process.argv.slice(2);
const { chromium } = require(path.join(repo, "node_modules", "@playwright", "test"));
const FPS = 30;
const SECONDS = Number(secondsArg || 12.6);

const VIRTUAL_CLOCK = () => {
  const realRAF = window.requestAnimationFrame.bind(window);
  const realNow = performance.now.bind(performance);
  const realSetTimeout = window.setTimeout.bind(window);
  const realDateNow = Date.now;
  const dateOffset = realDateNow() - realNow();
  let vnow = realNow();
  let auto = true;
  let lastReal = realNow();
  let seq = 1;
  const timers = new Map();
  let rafs = new Map();
  performance.now = () => vnow;
  Date.now = () => Math.round(dateOffset + vnow);
  window.requestAnimationFrame = (cb) => { const id = seq++; rafs.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };
  const add = (fn, ms, args, repeat) => {
    const id = seq++;
    const delay = Math.max(0, Number(ms) || 0);
    timers.set(id, { fn, at: vnow + delay, delay, args, repeat });
    return id;
  };
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => add(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  const run = (fn, args) => { try { typeof fn === "function" ? fn(...args) : (0, eval)(fn); } catch (e) { console.error(e); } };
  const advance = (dt) => {
    const target = vnow + dt;
    for (;;) {
      let next = null;
      for (const [id, t] of timers) if (t.at <= target && (!next || t.at < next[1].at)) next = [id, t];
      if (!next) break;
      const [id, t] = next;
      vnow = Math.max(vnow, t.at);
      if (t.repeat) t.at += Math.max(1, t.delay); else timers.delete(id);
      run(t.fn, t.args);
    }
    vnow = target;
    const q = rafs; rafs = new Map();
    for (const cb of q.values()) run(cb, [vnow]);
  };
  const pump = () => {
    if (!auto) return;
    const r = realNow();
    advance(r - lastReal);
    lastReal = r;
    realSetTimeout(pump, 16);
  };
  realSetTimeout(pump, 16);
  // Tras un paso, deja que React pinte (dos fotogramas reales) antes de capturar.
  const settle = () => new Promise((res) => realRAF(() => realRAF(() => res())));
  window.__vt = {
    manual() { auto = false; },
    async step(ms) { advance(ms); await settle(); },
  };
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 800 }, deviceScaleFactor: 1 });
  await page.addInitScript(VIRTUAL_CLOCK);
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__vt.manual());
  const n = Math.round(SECONDS * FPS);
  const index = [];
  for (let k = 0; k < n; k++) {
    await page.evaluate((ms) => window.__vt.step(ms), 1000 / FPS);
    const name = `f${String(k).padStart(5, "0")}.jpg`;
    await page.screenshot({ path: path.join(out, name), type: "jpeg", quality: 95 });
    index.push({ name, t: k / FPS });
  }
  fs.writeFileSync(path.join(out, "index.json"), JSON.stringify(index));
  console.log("frames", n);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
