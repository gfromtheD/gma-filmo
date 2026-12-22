/** Captura Inicio "de lejos": una ventana muy ancha equivale a alejar el zoom del navegador. */
const path = require("path");
const [repo, outDir] = process.argv.slice(2);
const { chromium } = require(path.join(repo, "node_modules", "@playwright", "test"));
(async () => {
  const browser = await chromium.launch();
  for (const [w, h, name] of [[4800, 2400, "inicio-4800.png"], [5760, 2880, "inicio-5760.png"]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    await context.addCookies([{ name: "gma_guest", value: "1", url: "http://localhost:3000" }]);
    const page = await context.newPage();
    await page.goto("http://localhost:3000/inicio", { waitUntil: "networkidle", timeout: 180000 });
    await page.waitForTimeout(5000);
    await page.screenshot({ path: path.join(outDir, name), type: "png" });
    await context.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
