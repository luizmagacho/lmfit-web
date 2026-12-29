import { describe, expect, it } from "vitest";
import { filterByCategory, highlightsOf, type StoreCategory } from "./storeCategories";

const cat = (id: string, extra: Partial<StoreCategory> = {}): StoreCategory => ({
  id, name: id, slug: id, featured: false, highlightOrder: 0, logoUrl: null, ...extra,
});
const all = [cat("muza", { featured: true, highlightOrder: 1 }), cat("lmfit", { featured: true }), cat("oculta")];
const items = [{ storeCategoryId: "muza" }, { storeCategoryId: "lmfit" }, {}];

describe("storeCategories", () => {
  it("filtra pela subcategoria escolhida", () => {
    expect(filterByCategory(items, all, "muza")).toHaveLength(1);
  });

  it("sem seleção ou com seleção que não existe mais, mostra tudo", () => {
    expect(filterByCategory(items, all, null)).toHaveLength(3);
    expect(filterByCategory(items, all, "apagada")).toHaveLength(3);
  });

  it("com uma só subcategoria no topo não separa nem filtra", () => {
    const one = [cat("lmfit", { featured: true }), cat("muza")];
    expect(highlightsOf(one)).toEqual([]);
    expect(filterByCategory(items, one, "lmfit")).toHaveLength(3);
  });

  it("destaques seguem a ordem escolhida no painel", () => {
    expect(highlightsOf(all).map((c) => c.id)).toEqual(["lmfit", "muza"]);
  });
});
