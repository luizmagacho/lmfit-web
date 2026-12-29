"use client";

import { useRef, useState, useMemo, useEffect } from "react";
import { http } from "@/lib/http";
import { ProductImageCell } from "@/components/ProductImageCell";
import { ProductVariantsEditor, generateSkuSuggestion } from "@/components/ProductVariantsEditor";
import { ReadyMadeItemFields, type ReadyMadeValue } from "@/components/ReadyMadeItemFields";
import { ResourceList, type ResourceColumn } from "@/components/ResourceList";
import { formatBRL } from "@/lib/formatMoney";
import {
  draftsToApiVariants,
  flattenFirstVariantOnRow,
  priceRangeFromRow,
  validateVariantDrafts,
  type ProductVariantDraft,
} from "@/lib/products/variantDrafts";
import { lmfitTokens } from "@/theme/tokens";

type Row = Record<string, unknown>;

function formatPriceCell(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  if (!Number.isFinite(n)) return String(v);
  return formatBRL(n);
}

function variantSummaryCell(row: Row): string {
  const v = row.variants;
  if (Array.isArray(v) && v.length > 1) return `${v.length} variações`;
  if (Array.isArray(v) && v.length === 1) {
    const o = v[0] as Record<string, unknown>;
    const bits = [o.color, o.size]
      .map((x) => (x != null && String(x).trim() ? String(x).trim() : ""))
      .filter(Boolean);
    return bits.join(" · ") || "1 variação";
  }
  return "Único";
}

/** All form columns — the modal shows everything */
const columns: ResourceColumn[] = [
  { key: "_id", label: "ID", editable: false, hiddenOnMobile: true, hideInForm: true },
  {
    key: "images",
    label: "Imagens",
    fieldType: "imageFile",
    formSpan: "full",
    imageFile: {
      uploadEndpoint: "/products/images",
      fieldName: "file",
      maxBytes: 5 * 1024 * 1024,
      multiple: true,
      syncPrimaryKey: "primaryImageUrl",
    },
  },
  { key: "name", label: "Nome", required: true, placeholder: "Nome do produto" },
  { key: "variants", label: "Variações", editable: false, excel: false, hiddenOnMobile: true },
  {
    key: "sku",
    label: "SKU (1ª var.)",
    hideInForm: true,
    required: false,
    placeholder: "Sincronizado com a 1ª linha de variações",
  },
  {
    key: "price",
    label: "Preço (1ª var.)",
    fieldType: "number",
    hideInForm: true,
    required: false,
    numberStep: "0.01",
  },
  {
    key: "compareAtPrice",
    label: "Preço comparado",
    fieldType: "number",
    numberStep: "0.01",
    placeholder: "Preço original antes do desconto (opcional)",
  },
  {
    key: "priceWholesale",
    label: "Preço de atacado",
    fieldType: "number",
    numberStep: "0.01",
    placeholder: "Opcional — deixe em branco pra não ter preço de atacado",
  },
  {
    key: "minWholesaleQty",
    label: "Qtd. mínima para o atacado",
    fieldType: "number",
    placeholder: "Opcional — em branco = 1 (sem mínimo, qualquer quantidade vende normal)",
  },
  {
    key: "category",
    label: "Categoria",
    required: true,
    placeholder: "Ex.: Leggings, Shorts, Acessórios",
  },
  {
    key: "quantityInStock",
    label: "Estoque (1ª var.)",
    fieldType: "number",
    hideInForm: true,
    required: false,
  },
  {
    key: "barcode",
    label: "Cód. de barras (EAN/GTIN)",
    // A edição de verdade agora é por variante, dentro de `ProductVariantsEditor` — este campo
    // no nível do produto nunca era lido por `mergeSubmitPayload` (só existia pra alimentar a
    // coluna de importação/exportação em massa via Excel), então mostrá-lo no modal de
    // criar/editar era enganoso: dava a impressão de que preenchê-lo tinha efeito.
    hideInForm: true,
  },
  { key: "weightGrams", label: "Peso (g)", fieldType: "number" },
  {
    key: "description",
    label: "Descrição",
    fieldType: "textarea",
    formSpan: "full",
    placeholder: "Descrição para o site (opcional)",
  },
  { key: "slug", label: "Slug (URL)", placeholder: "opcional — gerado a partir do nome se vazio" },
  { key: "active", label: "Ativo na loja", fieldType: "checkbox", defaultValue: "true" },
];

/** Only these keys appear in the table — keeps it focused and readable */
const TABLE_COLUMNS = ["images", "name", "variants", "price", "active"] as const;

const EMPTY_READY_MADE: ReadyMadeValue = {
  isReadyMade: false,
  supplierId: "",
  costPrice: 0,
  markupPercent: 0,
  computedPrice: 0,
};

export function ProductsClient() {
  const variantsRef = useRef<ProductVariantDraft[]>([]);
  const readyMadeRef = useRef<ReadyMadeValue>(EMPTY_READY_MADE);
  const [applyPriceToken, setApplyPriceToken] = useState(0);
  const [search, setSearch] = useState("");
  const [brandOptions, setBrandOptions] = useState<{ value: string; label: string }[] | null>(null);

  useEffect(() => {
    http
      .get<{ _id: string; name: string }[]>("/store-categories")
      .then(({ data }) =>
        setBrandOptions([{ value: "", label: "Sem subcategoria" }, ...data.map((c) => ({ value: c._id, label: c.name }))]),
      )
      .catch(() => setBrandOptions(null));
  }, []);

  // O campo só entra depois que a lista carregou: um seletor vazio apagaria a subcategoria ao salvar.
  const formColumns = useMemo<ResourceColumn[]>(() => {
    if (!brandOptions) return columns;
    const at = columns.findIndex((c) => c.key === "category") + 1;
    const brand: ResourceColumn = {
      key: "storeCategoryId",
      label: "Subcategoria (marca)",
      fieldType: "select",
      selectOptions: brandOptions,
      excel: false,
    };
    return [...columns.slice(0, at), brand, ...columns.slice(at)];
  }, [brandOptions]);

  const filterRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return undefined;
    return (rows: Row[]) =>
      rows.filter((r) => {
        const haystack = [r.name, r.sku, r.category]
          .filter(Boolean)
          .map((x) => String(x).toLowerCase())
          .join(" ");
        return haystack.includes(q);
      });
  }, [search]);

  return (
    <ResourceList
      title="Produtos"
      endpoint="/products"
      exportFileBase="produtos"
      modalLayout="wide"
      modalTitleCreate="Novo produto"
      modalTitleEdit="Editar produto"
      columns={formColumns}
      tableColumns={[...TABLE_COLUMNS]}
      filterRows={filterRows}
      normalizeRowForForm={flattenFirstVariantOnRow}
      toolbarExtras={
        <div className="flex items-center gap-2">
          <div className="relative">
            <span
              className="absolute left-3 top-1/2 -translate-y-1/2 text-base pointer-events-none select-none"
              aria-hidden
            >
              🔍
            </span>
            <input
              type="search"
              placeholder="Buscar por nome, SKU ou categoria…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 rounded-md border text-sm min-h-10 w-72"
              style={{ borderColor: lmfitTokens.border, color: lmfitTokens.text }}
            />
          </div>
          {search && (
            <button
              type="button"
              className="text-xs underline"
              style={{ color: lmfitTokens.textMuted }}
              onClick={() => setSearch("")}
            >
              Limpar
            </button>
          )}
        </div>
      }
      formAppendix={(ctx) => (
        <>
          <ReadyMadeItemFields
            resetKey={ctx.formResetKey}
            productRow={ctx.modal === "edit" ? ctx.editingRow : null}
            onChange={(v) => {
              readyMadeRef.current = v;
              if (v.isReadyMade && v.costPrice > 0 && v.isUserEdit) {
                setApplyPriceToken((n) => n + 1);
              }
            }}
          />
          <ProductVariantsEditor
            resetKey={ctx.formResetKey}
            productRow={ctx.modal === "edit" ? ctx.editingRow : null}
            productName={ctx.formValues.name || ""}
            applyPriceToAll={
              readyMadeRef.current.isReadyMade && readyMadeRef.current.costPrice > 0
                ? { value: readyMadeRef.current.computedPrice, token: applyPriceToken }
                : undefined
            }
            onDraftsChange={(d) => {
              variantsRef.current = d;
              const f = d[0];
              if (!f) return;
              ctx.setFormValues((prev) => ({
                ...prev,
                sku: f.sku,
                price: Number.isFinite(f.price) ? f.price.toFixed(2) : prev.price,
                quantityInStock: String(Math.max(0, Math.floor(f.quantityInStock))),
              }));
            }}
          />
        </>
      )}
      validateBeforeSubmit={(ctx) => {
        const productName = ctx.formValues.name || "";
        const drafts = variantsRef.current;
        for (const d of drafts) {
          if (!d.sku.trim()) {
            d.sku = generateSkuSuggestion(productName, d.color, d.size);
          }
        }
        const variantsError = validateVariantDrafts(drafts);
        if (variantsError) return variantsError;

        const rm = readyMadeRef.current;
        if (rm.isReadyMade) {
          if (!rm.supplierId) return "Item pronto precisa de um fornecedor.";
          if (!(rm.costPrice > 0)) return "Item pronto precisa de um preço de custo maior que zero.";
          if (rm.markupPercent < 0) return "Margem não pode ser negativa.";
        }
        return null;
      }}
      mergeSubmitPayload={(body) => {
        const drafts = variantsRef.current;
        const rm = readyMadeRef.current;
        const first = drafts[0];
        const withReadyMade = {
          ...body,
          sourceType: rm.isReadyMade ? "ready_made" : "manufactured",
          ...(rm.isReadyMade
            ? { supplierId: rm.supplierId, costPrice: rm.costPrice, markupPercent: rm.markupPercent }
            : {}),
        };
        if (!first) return withReadyMade;
        return {
          ...withReadyMade,
          sku: first.sku.trim(),
          price: first.price,
          quantityInStock: Math.max(0, Math.floor(first.quantityInStock)),
          variants: draftsToApiVariants(drafts),
        };
      }}
      cellRender={{
        images: (row: Row) => <ProductImageCell row={row} />,

        name: (row: Row) => (
          <div className="min-w-0">
            <p
              className="font-medium truncate max-w-[14rem]"
              style={{ color: lmfitTokens.text }}
              title={String(row.name ?? "")}
            >
              {String(row.name ?? "—")}
            </p>
            {row.storeCategoryId ? (
              <p className="text-xs mt-0.5 truncate" style={{ color: lmfitTokens.accentBlue }}>
                {brandOptions?.find((o) => o.value === String(row.storeCategoryId))?.label}
              </p>
            ) : null}
            {row.category ? (
              <p className="text-xs mt-0.5 truncate" style={{ color: lmfitTokens.textMuted }}>
                {String(row.category)}
              </p>
            ) : null}
            {row.sku ? (
              <p className="text-xs mt-0.5 font-mono" style={{ color: lmfitTokens.textMuted }}>
                SKU: {String(row.sku)}
              </p>
            ) : null}
          </div>
        ),

        variants: (row: Row) => {
          const count = Array.isArray(row.variants) ? row.variants.length : 0;
          return (
            <span
              className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border bg-gray-50 dark:bg-white/10"
              style={{
                borderColor: lmfitTokens.border,
                color: lmfitTokens.textMuted,
              }}
            >
              {count > 1 ? `${count} var.` : variantSummaryCell(row)}
            </span>
          );
        },

        price: (row: Row) => {
          // Variações com preços diferentes: mostra a faixa "55,00/80,00".
          const range = priceRangeFromRow(row);
          const priceLabel =
            range && range.min !== range.max
              ? `${formatPriceCell(range.min)}/${formatPriceCell(range.max)}`
              : formatPriceCell(range ? range.min : (row.priceRetail ?? row.price));
          return (
            <div className="tabular-nums flex flex-col justify-center">
              {row.compareAtPrice ? (
                <span
                  className="text-[11px] line-through leading-none mb-0.5"
                  style={{ color: lmfitTokens.textMuted }}
                >
                  {formatPriceCell(row.compareAtPrice)}
                </span>
              ) : null}
              <span
                className="font-semibold text-sm whitespace-nowrap"
                style={{ color: row.compareAtPrice ? lmfitTokens.success : lmfitTokens.text }}
              >
                {priceLabel}
              </span>
            </div>
          );
        },

        active: (row: Row) => {
          const isActive = row.active === true || row.active === "true" || row.active === 1;
          return (
            <span
              className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: isActive
                  ? "color-mix(in srgb, var(--kivoni-success) 15%, transparent)"
                  : "var(--chart-track)",
                color: isActive ? "var(--kivoni-success)" : "var(--kivoni-text-muted)",
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: isActive
                    ? "var(--kivoni-success)"
                    : "var(--kivoni-text-muted)",
                }}
              />
              {isActive ? "Ativo" : "Inativo"}
            </span>
          );
        },
      }}
    />
  );
}
