"use client";

import { highlightsOf, type StoreCategory } from "@/lib/storeCategories";
import { lmfitTokens } from "@/theme/tokens";

/** Bolinhas no estilo "destaques" do Instagram: cada uma é um filtro dos produtos abaixo. */
export function StoreHighlights({
  categories,
  selectedId,
  onSelect,
}: {
  categories: StoreCategory[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const highlights = highlightsOf(categories);
  if (highlights.length === 0) return null;
  const active = highlights.some((h) => h.id === selectedId) ? selectedId : null;

  const circle = (key: string, id: string | null, name: string, logoUrl: string | null) => {
    const on = active === id;
    return (
      <button
        key={key}
        type="button"
        aria-pressed={on}
        onClick={() => onSelect(on ? null : id)}
        className="flex flex-col items-center gap-1.5 w-20 sm:w-24 flex-shrink-0"
      >
        <span
          className="w-[68px] h-[68px] sm:w-[88px] sm:h-[88px] rounded-full p-[3px] flex"
          style={{ backgroundColor: on ? lmfitTokens.primary : lmfitTokens.border }}
        >
          <span className="flex-1 rounded-full border-[3px] border-[var(--card-bg)] overflow-hidden flex items-center justify-center bg-white">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo enviada pelo lojista, de qualquer host
              <img src={logoUrl} alt="" className="w-full h-full object-contain" />
            ) : (
              <span className="w-full h-full flex items-center justify-center text-lg font-semibold text-white" style={{ backgroundColor: lmfitTokens.primary }}>
                {id ? name.slice(0, 2) : "★"}
              </span>
            )}
          </span>
        </span>
        <span className="text-xs text-center line-clamp-1" style={{ color: lmfitTokens.text, fontWeight: on ? 600 : 400 }}>
          {name}
        </span>
      </button>
    );
  };

  return (
    <nav aria-label="Destaques" className="flex gap-4 overflow-x-auto pb-1 mb-4 justify-center-safe">
      {circle("all", null, "Tudo", null)}
      {highlights.map((h) => circle(h.id, h.id, h.name, h.logoUrl))}
    </nav>
  );
}
