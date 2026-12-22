import { expect, test, type Page } from "@playwright/test";

/**
 * Cuadrícula de portadas del catálogo (horizontales 16:9). Columnas como en Filmin, con los cambios de escritorio
 * corridos por la escala de la interfaz (ver lib/catalog/grid.ts): 3 hasta 1300 px, 4 hasta 1900, 5 hasta 2400.
 */

const CASES: readonly { width: number; columns: number }[] = [
  { width: 390, columns: 1 },
  { width: 600, columns: 1 },
  { width: 719, columns: 1 },
  { width: 720, columns: 2 },
  { width: 900, columns: 2 },
  { width: 999, columns: 2 },
  { width: 1000, columns: 3 },
  { width: 1024, columns: 3 },
  { width: 1149, columns: 3 },
  { width: 1299, columns: 3 },
  { width: 1300, columns: 4 },
  { width: 1440, columns: 4 },
  { width: 1536, columns: 4 },
  { width: 1899, columns: 4 },
  { width: 1900, columns: 5 },
  { width: 2399, columns: 5 },
  { width: 2400, columns: 6 },
  { width: 2560, columns: 6 },
];

async function measure(page: Page, width: number) {
  await page.context().addCookies([{ name: "gma_guest", value: "1", url: `http://localhost:${process.env.E2E_PORT ?? 3000}` }]);
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/cortos", { waitUntil: "load" });
  const grid = page.locator("div.grid:has(> [class*='group/card']:nth-child(10))").first(); // la cuadrícula de cortos (la de las colecciones no lleva tarjetas de título)
  await expect(grid).toBeVisible({ timeout: 20_000 });
  return grid.evaluate((el) => {
    const cards = [...el.children] as HTMLElement[];
    const rects = cards.slice(0, 40).map((c) => c.getBoundingClientRect());
    const first = rects[0]!;
    const columns = new Set(rects.map((r) => Math.round(r.left))).size;
    const art = cards[0]!.querySelector("div.aspect-video, img, [class*='aspect']")?.getBoundingClientRect() ?? first;
    const gaps = rects.slice(1).filter((r) => Math.abs(r.top - first.top) < 2).map((r, i) => Math.round(r.left - rects[i]!.right));
    return {
      columns,
      cardWidth: Math.round(first.width),
      ratio: Number((art.width / art.height).toFixed(2)),
      columnGap: gaps[0] ?? null,
      unit: parseFloat(getComputedStyle(document.documentElement).fontSize) / 16,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      cardCount: cards.length,
    };
  });
}

for (const { width, columns } of CASES) {
  test(`a ${width}px la cuadrícula tiene ${columns} columna${columns > 1 ? "s" : ""} y portadas con buen tamaño`, async ({ page }) => {
    const m = await measure(page, width);
    expect(m.columns).toBe(columns);
    expect(m.overflow).toBe(false);
    // Nunca pequeñas ni gigantes: banda de movy.sx (282–357) con margen para el cambio de columnas y el móvil.
    expect(m.cardWidth).toBeGreaterThanOrEqual(width < 720 ? 280 : 240);
    expect(m.cardWidth).toBeLessThanOrEqual(width < 720 ? 700 : 470);
    // Se mantienen horizontales (16:9), nunca cuadradas ni verticales.
    expect(m.ratio).toBeGreaterThan(1.7);
    expect(m.ratio).toBeLessThan(1.85);
    if (columns > 1) expect(Math.abs((m.columnGap ?? 0) - Math.round(16 * m.unit))).toBeLessThanOrEqual(1); // 16 px, con la escala
  });
}

test("de 1200 a 2200 px las portadas no bajan de 255 px ni pasan de 440 px (Filmin: 252–415)", async ({ page }) => {
  for (const width of [1200, 1280, 1366, 1440, 1536, 1600, 1920, 2200]) {
    const m = await measure(page, width);
    expect(m.cardWidth, `a ${width}px`).toBeGreaterThanOrEqual(255);
    expect(m.cardWidth, `a ${width}px`).toBeLessThanOrEqual(440);
  }
});

test("la página «Películas» (/peliculas) usa la misma cuadrícula que los cortos", async ({ page }) => {
  await page.context().addCookies([{ name: "gma_guest", value: "1", url: `http://localhost:${process.env.E2E_PORT ?? 3000}` }]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/peliculas", { waitUntil: "load" });
  await expect(page.getByRole("heading", { name: "Películas", level: 1 })).toBeVisible({ timeout: 20_000 });
  // La cuadrícula del catálogo se reconoce por su clase de 4 columnas (el primer `div.grid` de la página es la barra superior).
  const cols = await page.locator('div.grid[class*="min-[1300px]:grid-cols-4"]').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(cols).toBe(4);
});
