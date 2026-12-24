import { expect, test, type Page } from "@playwright/test";

/** Carruseles de la portada: cabeceras con subtítulo, pies de tarjeta y Top 10 con tarjeta que se expande. */
test.use({ viewport: { width: 1440, height: 900 } });

async function openHome(page: Page) {
  await page.context().addCookies([
    { name: "gma_guest", value: "1", url: `http://localhost:${process.env.E2E_PORT ?? 3000}` },
  ]);
  await page.goto("/inicio", { waitUntil: "load" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

const topTen = (page: Page) => page.locator('section[aria-label="Selección de Manzoo"]');

async function slotWidths(page: Page): Promise<number[]> {
  return topTen(page).locator("article").evaluateAll((els) =>
    els.slice(0, 4).map((el) => Math.round(el.getBoundingClientRect().width)),
  );
}

test.describe("cabeceras y pies de tarjeta", () => {
  test("cada fila lleva título y subtítulo, con la barra de acento", async ({ page }) => {
    await openHome(page);
    const row = page.locator("section.group\\/row", { has: page.getByRole("heading", { name: "Recién llegados" }) });
    await row.scrollIntoViewIfNeeded();
    await expect(row.getByText("Lo último que se ha añadido al catálogo")).toBeVisible();
    const header = row.getByRole("heading", { name: "Recién llegados" }).locator("..");
    // 0,1875 rem: en escritorio la plataforma va compacta (raíz de 9 px) y el navegador redondea el borde a 1–2 px.
    const bar = await header.evaluate((el) => parseFloat(getComputedStyle(el).borderLeftWidth));
    expect(bar).toBeGreaterThanOrEqual(1);
    expect(bar).toBeLessThanOrEqual(2);
  });

  test("bajo cada portada va el título y el año, sin etiqueta de Cortometraje", async ({ page }) => {
    await openHome(page);
    const row = page.locator("section.group\\/row", { has: page.getByRole("heading", { name: "Recién llegados" }) });
    await row.scrollIntoViewIfNeeded();
    const caption = row.locator("div.snap-x h3").first();
    await expect(caption).toBeVisible();
    await expect(row.locator("div.snap-x").first()).not.toContainText(/cortometraje/i);
    await expect(caption.locator("xpath=following-sibling::p")).toContainText(/\d{4}/);
  });
});

test.describe("Top 10", () => {
  test("la primera tarjeta es ancha (666 px a 1440 px) y el resto verticales (216 px): caben la abierta y tres recogidas", async ({ page }) => {
    await openHome(page);
    await topTen(page).scrollIntoViewIfNeeded();
    await expect.poll(() => slotWidths(page)).toEqual([666, 216, 216, 216]);
    await expect(topTen(page).getByRole("link", { name: "Ver ahora" })).toHaveCount(1);
  });

  test("al pasar el cursor por otra tarjeta se expande y la anterior se recoge", async ({ page }) => {
    await openHome(page);
    const section = topTen(page);
    await section.scrollIntoViewIfNeeded();
    const third = section.locator("article").nth(2);
    const box = await third.boundingBox();
    await page.mouse.move((box?.x ?? 0) + 40, (box?.y ?? 0) + 140, { steps: 4 });
    await expect.poll(() => slotWidths(page), { timeout: 4_000 }).toEqual([216, 216, 666, 216]);
    // El botón de ver y la descripción pasan a la tarjeta abierta.
    await expect(third.getByRole("link", { name: "Ver ahora" })).toBeVisible();
    await expect(section.locator("article").first().getByRole("link", { name: "Ver ahora" })).toHaveCount(0);
  });

  test("el botón Ver ahora lleva al reproductor y el resto de la tarjeta a la ficha", async ({ page }) => {
    await openHome(page);
    await topTen(page).scrollIntoViewIfNeeded();
    await topTen(page).getByRole("link", { name: "Ver ahora" }).click();
    await expect(page).toHaveURL(/\/ver\//);
  });
});

test("orden de las filas: recién llegados, Top 10, recomendaciones y, al final, colecciones", async ({ page }) => {
  await openHome(page);
  // Solo el contenido de la página: los títulos del pie de página (Explorar, Proyecto, Legal) no son filas.
  const titles = await page.getByRole("main").getByRole("heading", { level: 2 }).allInnerTexts();
  const at = (text: string) => titles.findIndex((t) => t.trim() === text);
  expect(at("Recién llegados")).toBeGreaterThanOrEqual(0);
  expect(at("Recién llegados")).toBeLessThan(at("Selección de Manzoo"));
  expect(at("Selección de Manzoo")).toBeLessThan(at("Colecciones para ti"));
  // Cualquier fila recomendada (Porque viste…, Más de…, Creemos que…) queda entre el Top 10 y las colecciones.
  expect(titles.at(-1)?.trim()).toBe("Colecciones para ti");
});

/**
 * Tamaño de las tarjetas: cada celda se calcula para que quepan N tarjetas completas más un trozo (~0,16) de la
 * siguiente, que invita a deslizar. N = 2 en tableta, 3 desde 1000 px y 4 desde 1100 px (en escritorio la plataforma
 * va compacta, como el navegador al 50 %, así que el corte de 2200 px de ventana doble cae en 1100). Las portadas van casi
 * juntas: 3 px a cada lado de la imagen y 9 px de margen en la fila, así que la primera queda a 12 px del borde,
 * alineada con la barra del título. Todo en rem: desde 1024 px la raíz de la plataforma es de 9 px.
 */
const PEEK = 0.16;
const SIZES: ReadonlyArray<readonly [number, number]> = [
  // ancho, tarjetas completas visibles (N)
  [768, 2],
  [999, 2],
  [1000, 3],
  [1024, 3],
  [1099, 3],
  [1100, 4],
  [1280, 4],
  [1536, 4],
  [1920, 4],
  [2560, 4],
];

for (const [width, visible] of SIZES) {
  test(`a ${width}px caben ${visible} tarjetas y un trozo de la siguiente, en 16:9, alineadas con el título`, async ({ browser }) => {
    const baseURL = `http://localhost:${process.env.E2E_PORT ?? 3000}`;
    const context = await browser.newContext({ baseURL, viewport: { width, height: Math.round(width * 0.6) }, reducedMotion: "reduce" });
    await context.addCookies([{ name: "gma_guest", value: "1", url: baseURL }]);
    const page = await context.newPage();
    await page.goto("/inicio", { waitUntil: "load" });
    const row = page.locator("section.group\\/row", { has: page.getByRole("heading", { name: "Recién llegados" }) });
    await row.scrollIntoViewIfNeeded();
    const metrics = await row.evaluate((section) => {
      const scroller = section.querySelector("div.overflow-x-auto") as HTMLElement;
      const slots = [...scroller.children] as HTMLElement[];
      const art = slots[0]!.querySelector("a > div") as HTMLElement;
      const box = art.getBoundingClientRect();
      const slot = slots[0]!.getBoundingClientRect();
      const titleBar = section.querySelector("h2")!.parentElement!;
      return {
        unit: parseFloat(getComputedStyle(document.documentElement).fontSize) / 16,
        artX: box.x,
        titleX: titleBar.getBoundingClientRect().x,
        slotW: slot.width,
        artW: box.width,
        artH: box.height,
        inset: box.x - slot.x,
        padL: parseFloat(getComputedStyle(scroller).paddingLeft),
        clientW: scroller.clientWidth,
        fully: slots.filter((s) => s.getBoundingClientRect().right <= window.innerWidth + 1).length,
      };
    });
    // La celda reparte lo que queda tras el margen izquierdo entre N tarjetas y el trozo de la siguiente.
    const expectedSlot = (metrics.clientW - metrics.padL) / (visible + PEEK);
    expect(Math.abs(metrics.slotW - expectedSlot)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(metrics.inset - 3 * metrics.unit)).toBeLessThanOrEqual(1);
    expect(Math.abs(metrics.artW - (metrics.slotW - 6 * metrics.unit))).toBeLessThanOrEqual(1);
    expect(Math.abs(metrics.artW / metrics.artH - 16 / 9)).toBeLessThan(0.02); // siempre 16:9
    expect(Math.abs(metrics.artX - 12 * metrics.unit)).toBeLessThanOrEqual(1);
    expect(Math.abs(metrics.titleX - metrics.artX)).toBeLessThanOrEqual(1); // la portada y la barra del título empiezan en la misma línea
    expect(metrics.fully).toBe(visible);
    await context.close();
  });
}

test("a 1536 px (portátil con Windows al 125 %) la plataforma va compacta (raíz de 9 px) y caben 4 portadas de ~365 px", async ({ browser }) => {
  const baseURL = `http://localhost:${process.env.E2E_PORT ?? 3000}`;
  const context = await browser.newContext({ baseURL, viewport: { width: 1536, height: 730 }, reducedMotion: "reduce" });
  await context.addCookies([{ name: "gma_guest", value: "1", url: baseURL }]);
  const page = await context.newPage();
  await page.goto("/inicio", { waitUntil: "load" });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("9px");
  const row = page.locator("section.group\\/row", { has: page.getByRole("heading", { name: "Recién llegados" }) });
  await row.scrollIntoViewIfNeeded();
  const artW = await row.evaluate((s) => (s.querySelector("div.overflow-x-auto a > div") as HTMLElement).getBoundingClientRect().width);
  expect(Math.abs(artW - 365)).toBeLessThanOrEqual(6);
  await context.close();
});
