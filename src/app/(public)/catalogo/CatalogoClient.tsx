"use client";

import { useEffect, useState } from "react";
import { publicHttp } from "@/lib/publicHttp";
import { extractListItems } from "@/lib/normalizeApiList";
import { SimpleCatalogFilters } from "@/components/organisms/SimpleCatalogFilters";
import { SimpleProductGrid } from "@/components/organisms/SimpleProductGrid";
import type { CatalogProduct } from "@/components/organisms/ProductGrid";
import { useCartStore } from "@/stores/useCartStore";
import { lmfitTokens } from "@/theme/tokens";
import { useTenant } from "@/context/TenantContext";
import { StoreHighlights } from "@/components/organisms/StoreHighlights";
import { useStoreCategories } from "@/hooks/useStoreCategories";
import { filterByCategory } from "@/lib/storeCategories";

/** Igual a `LojaClient.tsx`: os filtros (busca, estoque, lançamentos) são aplicados no cliente
 *  sobre `items` inteiro, então a busca precisa trazer o catálogo completo de uma vez — sem
 *  `limit`, a API devolve só a primeira página (20 itens por padrão) e some com o resto.
 *  `SimpleProductGrid` revela essa lista aos poucos conforme o scroll (`useInfiniteReveal`). */
const CATALOG_SCAN_LIMIT = 500;

export function CatalogoClient() {
  const { tenant } = useTenant();
  const [items, setItems] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const role = useCartStore((s) => s.role);
  const { categories, selectedId, select } = useStoreCategories();
  const visibleItems = filterByCategory(items, categories, selectedId);

  useEffect(() => {
    let cancelled = false;

    async function load(showSpinner: boolean) {
      if (showSpinner) setLoading(true);
      try {
        const { data } = await publicHttp.get<unknown>("/public/catalog/products", {
          params: { limit: CATALOG_SCAN_LIMIT },
        });
        const list = extractListItems(data) as CatalogProduct[];
        if (!cancelled) {
          setItems(list.length ? list : (Array.isArray(data) ? (data as CatalogProduct[]) : []));
          setErr(null);
        }
      } catch {
        if (!cancelled) setErr("Não foi possível carregar o catálogo.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load(true);

    // Mesma lógica de LojaClient.tsx: sem isso, uma aba aberta por um tempo mostra pra sempre o
    // catálogo de quando carregou, deixando o cliente clicar num produto já desativado/apagado.
    function onVisible() {
      if (document.visibilityState === "visible") void load(false);
    }
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold font-sans" style={{ color: lmfitTokens.text }}>
          {tenant?.storefront?.catalogTitle || "Catálogo"}
        </h1>
        <p className="text-sm" style={{ color: lmfitTokens.textMuted }}>
          {role === "wholesaler" || role === "staff"
            ? "Você está vendo preços de atacado."
            : "Compre a partir de R$ para levar no atacado; filtros e estoque em tempo real."}
        </p>
      </header>
      <StoreHighlights categories={categories} selectedId={selectedId} onSelect={select} />
      <SimpleCatalogFilters />
      {err ? (
        <p className="text-sm" style={{ color: lmfitTokens.error }}>
          {err}
        </p>
      ) : null}
      <SimpleProductGrid items={visibleItems} loading={loading} role={role} />
    </div>
  );
}
