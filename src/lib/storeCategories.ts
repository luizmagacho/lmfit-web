/** Subcategoria da loja (ex.: as marcas LMFit e Muza), como a API entrega. */
export type StoreCategory = {
  id: string;
  name: string;
  slug: string;
  featured: boolean;
  highlightOrder: number;
  logoUrl: string | null;
};

/** Bolinhas que o site mostra. Com uma só subcategoria não há o que separar, então nenhuma. */
export function highlightsOf(all: StoreCategory[]): StoreCategory[] {
  const top = all.filter((c) => c.featured).sort((a, b) => a.highlightOrder - b.highlightOrder);
  return top.length > 1 ? top : [];
}

export function filterByCategory<T extends object>(items: T[], all: StoreCategory[], id: string | null): T[] {
  // Só filtra pelo que tem bolinha na tela: senão um link antigo esconderia peças sem como limpar.
  if (!id || !highlightsOf(all).some((c) => c.id === id)) return items;
  return items.filter((p) => String((p as { storeCategoryId?: unknown }).storeCategoryId ?? "") === id);
}
