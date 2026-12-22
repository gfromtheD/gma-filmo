import { expect, test } from "@playwright/test";
import {
  CAROUSEL_SLOT_INSET,
  REFERENCE_IMAGE_WIDTH,
  carouselColumns,
  carouselPadLeft,
  carouselSlotWidth,
  layoutViewportWidth,
  topTenScale,
} from "../../lib/home/carousel-geometry";

test.describe("layoutViewportWidth (plataforma compacta, como al 50 %)", () => {
  test("en escritorio cuenta el doble; en móvil y tableta, igual", () => {
    expect(layoutViewportWidth(390)).toBe(390);
    expect(layoutViewportWidth(1023)).toBe(1023);
    expect(layoutViewportWidth(1024)).toBe(2048);
    expect(layoutViewportWidth(1920)).toBe(3840);
    expect(carouselColumns(layoutViewportWidth(1099))).toBe(3);
    expect(carouselColumns(layoutViewportWidth(1100))).toBe(4);
  });
});

test.describe("carouselColumns (N tarjetas completas + un trozo)", () => {
  test("2 en tableta, 3 desde 1000 px y 4 desde 2200 px", () => {
    expect(carouselColumns(767)).toBeNull(); // móvil: no usa esta regla
    expect(carouselColumns(768)).toBe(2);
    expect(carouselColumns(999)).toBe(2);
    expect(carouselColumns(1000)).toBe(3);
    expect(carouselColumns(1536)).toBe(3);
    expect(carouselColumns(2199)).toBe(3);
    expect(carouselColumns(2200)).toBe(4);
  });
});

test.describe("carouselPadLeft", () => {
  test("9 px sin escalar, y crece con la raíz", () => {
    expect(carouselPadLeft()).toBe(9);
    expect(carouselPadLeft(16)).toBe(9);
    expect(carouselPadLeft(24)).toBe(13.5);
  });
});

test.describe("carouselSlotWidth", () => {
  test("reparte lo que queda tras el margen entre N tarjetas y el trozo de la siguiente", () => {
    expect(carouselSlotWidth(1440, 1440)).toBeCloseTo((1440 - 9) / 3.16, 5);
    expect(carouselSlotWidth(1536, 1536, 24)).toBeCloseTo((1536 - 13.5) / 3.16, 5);
  });
  test("en móvil no aplica", () => {
    expect(carouselSlotWidth(390, 390)).toBeNull();
  });
});

test.describe("topTenScale (el Top 10 crece lo mismo que las portadas de las demás filas)", () => {
  const imageWidth = (w: number, root = 16) => (carouselSlotWidth(w, w, root) ?? 0) - (CAROUSEL_SLOT_INSET * root) / 16;

  const SIZES = [[1024, 16], [1280, 18], [1440, 19.25], [1536, 20], [1920, 20], [2560, 20]] as const;

  test("nunca crece más que las portadas: como mucho, el cociente entre la portada de ahora y la de antes (316 px)", () => {
    for (const [w, root] of SIZES) {
      const unit = root / 16;
      expect(topTenScale(w, w, root)).toBeLessThanOrEqual(imageWidth(w, root) / (REFERENCE_IMAGE_WIDTH * unit) + 1e-9);
    }
  });

  test("la tarjeta abierta y tres recogidas caben en la fila: al abrirse no se sale por la derecha", () => {
    for (const [w, root] of SIZES) {
      const unit = root / 16;
      const s = topTenScale(w, w, root);
      const used = (616 + 3 * 200) * unit * s + (2 * 12 + 3 * 6) * unit;
      expect(used).toBeLessThanOrEqual(w + 0.5);
    }
  });

  test("por debajo de 1024 px (formato móvil del Top 10) no cambia", () => {
    expect(topTenScale(1023, 1023)).toBe(1);
    expect(topTenScale(768, 768)).toBe(1);
    expect(topTenScale(390, 390)).toBe(1);
  });

  test("sin medida todavía (0) devuelve 1", () => {
    expect(topTenScale(0, 1440)).toBe(1);
  });
});
