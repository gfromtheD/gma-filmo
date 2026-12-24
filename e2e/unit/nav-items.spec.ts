import { expect, test } from "@playwright/test";
import { getNavItems } from "../../lib/layout/nav-items";

/** Menú de secciones de la cabecera: Mi Espacio ya no está (se abre desde el icono de guardados). */
test.describe("getNavItems", () => {
  test("para todo el mundo: Home, Películas y Cortos", () => {
    expect(getNavItems().map((i) => i.id)).toEqual(["home", "movies", "cortos"]);
  });

  test("«Mi Estudio» no aparece: está en cuarentena", () => {
    for (const item of getNavItems()) {
      expect(item.href).not.toBe("/mi-estudio");
      expect(item.label).not.toBe("Mi Estudio");
    }
  });

  test("ninguna entrada del menú lleva a Mi Espacio", () => {
    for (const item of getNavItems()) {
      expect(item.href).not.toBe("/mi-espacio");
      expect(item.label).not.toBe("Mi Espacio");
    }
  });
});
