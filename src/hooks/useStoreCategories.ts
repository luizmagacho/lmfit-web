"use client";

import { useCallback, useEffect, useState } from "react";
import { publicHttp } from "@/lib/publicHttp";
import type { StoreCategory } from "@/lib/storeCategories";

const PARAM = "marca";

/** Marcas da loja e a seleção atual, espelhada em `?marca=slug` pra o link ser compartilhável. */
export function useStoreCategories() {
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    publicHttp
      .get<StoreCategory[]>("/public/catalog/store-categories")
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data)) return;
        setCategories(data);
        const slug = new URLSearchParams(window.location.search).get(PARAM);
        setSelectedId(data.find((c) => c.slug === slug)?.id ?? null);
      })
      // Loja sem marcas (ou API antiga) continua funcionando, só sem os destaques.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const select = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      const url = new URL(window.location.href);
      const slug = categories.find((c) => c.id === id)?.slug;
      if (slug) url.searchParams.set(PARAM, slug);
      else url.searchParams.delete(PARAM);
      window.history.replaceState(window.history.state, "", url);
    },
    [categories],
  );

  return { categories, selectedId, select };
}
