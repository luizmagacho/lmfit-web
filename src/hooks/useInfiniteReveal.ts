"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Revela uma lista já carregada aos poucos conforme o usuário rola até o fim, em vez de montar
 * de uma vez centenas de cards/imagens (todo o catálogo já veio numa única busca — isso só
 * controla quantos itens dessa lista renderizar por vez). `resetKey` deve mudar exatamente
 * quando a lista de origem muda de identidade (filtro, busca ou novo fetch) pra voltar a
 * mostrar só a primeira leva nesses casos.
 */
export function useInfiniteReveal(totalLength: number, resetKey: string | number, step = 16) {
  const [visibleCount, setVisibleCount] = useState(step);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(step);
  }, [resetKey, step]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // rootMargin generoso — carrega a próxima leva um pouco antes do fim de fato aparecer na
    // tela, pra rolagem não "bater" visivelmente num carregamento perceptível.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleCount((c) => (c >= totalLength ? c : c + step));
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [step, totalLength]);

  return { visibleCount: Math.min(visibleCount, totalLength), sentinelRef };
}
