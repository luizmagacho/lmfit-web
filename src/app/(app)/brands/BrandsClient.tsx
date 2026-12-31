"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { http } from "@/lib/http";
import { extractListItems } from "@/lib/normalizeApiList";
import { validateProductImageFile } from "@/lib/imageUpload";
import { lmfitTokens } from "@/theme/tokens";

type Category = { _id: string; name: string; logoUrl?: string; featured: boolean; highlightOrder: number; active: boolean };
type ProductRow = { _id: string; name: string; storeCategoryId?: string | null };

function message(e: unknown, fallback: string) {
  const data = (e as { response?: { data?: { message?: string | string[] } } }).response?.data;
  return Array.isArray(data?.message) ? data.message[0] : (data?.message ?? fallback);
}

export function BrandsClient() {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [assigning, setAssigning] = useState<Category | null>(null);
  const closeAssign = useCallback(() => setAssigning(null), []);

  const load = useCallback(async () => {
    try {
      const { data } = await http.get<Category[]>("/store-categories");
      setItems(data);
    } catch (e) {
      toast.error(message(e, "Não foi possível carregar as subcategorias."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Executa a alteração, avisa se falhar e recarrega do servidor. */
  async function run(action: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      toast.error(message(e, fallback));
    } finally {
      await load();
      setBusy(false);
    }
  }

  const top = items.filter((c) => c.featured).sort((a, b) => a.highlightOrder - b.highlightOrder);
  const ordered = [...top, ...items.filter((c) => !c.featured)];
  const saveTop = (ids: string[]) => run(() => http.put("/store-categories/highlights", { ids }), "Não foi possível salvar os destaques.");

  function move(id: string, delta: number) {
    const ids = top.map((c) => c._id);
    const i = ids.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void saveTop(ids);
  }

  function uploadLogo(c: Category, file: File) {
    const invalid = validateProductImageFile(file);
    if (invalid) return void toast.error(invalid);
    void run(async () => {
      const form = new FormData();
      form.append("file", file);
      const { data } = await http.post<{ url: string }>("/products/images", form);
      await http.patch(`/store-categories/${c._id}`, { logoUrl: data.url });
    }, "Não foi possível enviar a logo.");
  }

  function rename(e: React.FormEvent) {
    e.preventDefault();
    if (!renaming?.name.trim()) return;
    const { id } = renaming;
    const value = renaming.name.trim();
    void run(async () => {
      await http.patch(`/store-categories/${id}`, { name: value });
      setRenaming(null);
    }, "Não foi possível renomear.");
  }

  function create(e: React.FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value) return;
    void run(async () => {
      await http.post("/store-categories", { name: value });
      setName("");
    }, "Não foi possível criar.");
  }

  const border = { borderColor: lmfitTokens.border };
  const button = "min-h-10 px-3 rounded-lg border text-sm disabled:opacity-40";

  return (
    <div className="space-y-4 max-w-4xl">
      <header>
        <h1 className="text-2xl font-semibold" style={{ color: lmfitTokens.text }}>Subcategorias e destaques</h1>
        <p className="text-sm mt-1" style={{ color: lmfitTokens.textMuted }}>
          Cada subcategoria no topo vira uma bolinha na loja e no catálogo. Tocar nela filtra os produtos. As bolinhas só aparecem quando há pelo menos duas no topo.
        </p>
      </header>

      <form onSubmit={create} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          aria-label="Nome da nova subcategoria"
          placeholder="Nome (ex.: Muza)"
          className="flex-1 min-h-10 border rounded-lg px-3 text-sm bg-transparent"
          style={{ ...border, color: lmfitTokens.text }}
        />
        <button type="submit" disabled={busy || !name.trim()} className="min-h-10 px-4 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ backgroundColor: lmfitTokens.primary }}>
          Criar
        </button>
      </form>

      {loading ? (
        <p className="text-sm" style={{ color: lmfitTokens.textMuted }}>Carregando…</p>
      ) : ordered.length === 0 ? (
        <p className="text-sm" style={{ color: lmfitTokens.textMuted }}>Nenhuma subcategoria ainda.</p>
      ) : (
        <ul className="space-y-2">
          {ordered.map((c) => (
            <li key={c._id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-[var(--card-bg)] p-3" style={border}>
              <span className="w-12 h-12 rounded-full border overflow-hidden bg-white flex items-center justify-center text-sm font-semibold text-neutral-700 flex-shrink-0" style={border}>
                {c.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- logo enviada pelo lojista
                  <img src={c.logoUrl} alt={`Logo ${c.name}`} className="w-full h-full object-contain" />
                ) : (
                  c.name.slice(0, 2)
                )}
              </span>
              {renaming?.id === c._id ? (
                <form onSubmit={rename} className="flex-1 min-w-[12rem] flex gap-2">
                  <input
                    autoFocus
                    value={renaming.name}
                    onChange={(e) => setRenaming({ id: c._id, name: e.target.value })}
                    onKeyDown={(e) => e.key === "Escape" && setRenaming(null)}
                    maxLength={60}
                    aria-label={`Novo nome de ${c.name}`}
                    className="flex-1 min-w-0 min-h-10 border rounded-lg px-3 text-sm bg-transparent"
                    style={{ ...border, color: lmfitTokens.text }}
                  />
                  <button type="submit" disabled={busy || !renaming.name.trim()} className={button} style={{ ...border, color: lmfitTokens.text }}>
                    OK
                  </button>
                </form>
              ) : (
                <>
                  <span className="flex-1 min-w-[8rem] font-medium" style={{ color: lmfitTokens.text }}>{c.name}</span>
                  <button type="button" className={button} style={{ ...border, color: lmfitTokens.text }} onClick={() => setRenaming({ id: c._id, name: c.name })}>
                    Renomear
                  </button>
                </>
              )}
              <label className={`${button} inline-flex items-center cursor-pointer`} style={{ ...border, color: lmfitTokens.text }}>
                {c.logoUrl ? "Trocar logo" : "Enviar logo"}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadLogo(c, file);
                    e.target.value = "";
                  }}
                />
              </label>
              <button type="button" className={button} style={{ ...border, color: lmfitTokens.text }} onClick={() => setAssigning(c)}>
                Produtos
              </button>
              <button
                type="button"
                aria-pressed={c.featured}
                disabled={busy}
                className={button}
                style={{ ...border, color: c.featured ? "#fff" : lmfitTokens.text, backgroundColor: c.featured ? lmfitTokens.primary : "transparent" }}
                onClick={() => saveTop(c.featured ? top.filter((t) => t._id !== c._id).map((t) => t._id) : [...top.map((t) => t._id), c._id])}
              >
                {c.featured ? "No topo" : "Oculta"}
              </button>
              <button type="button" aria-label={`Subir ${c.name}`} disabled={busy || !c.featured} className={button} style={{ ...border, color: lmfitTokens.text }} onClick={() => move(c._id, -1)}>
                <ChevronUp size={16} aria-hidden />
              </button>
              <button type="button" aria-label={`Descer ${c.name}`} disabled={busy || !c.featured} className={button} style={{ ...border, color: lmfitTokens.text }} onClick={() => move(c._id, 1)}>
                <ChevronDown size={16} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={`Apagar ${c.name}`}
                disabled={busy}
                className={button}
                style={{ ...border, color: lmfitTokens.error }}
                onClick={() => {
                  if (window.confirm(`Apagar "${c.name}"? Os produtos continuam cadastrados, só ficam sem subcategoria.`)) {
                    void run(() => http.delete(`/store-categories/${c._id}`), "Não foi possível apagar.");
                  }
                }}
              >
                <Trash2 size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {assigning ? <AssignProducts category={assigning} onClose={closeAssign} /> : null}
    </div>
  );
}

/** Marca vários produtos de uma vez; desmarcar tira o produto da subcategoria. */
function AssignProducts({ category, onClose }: { category: Category; onClose: () => void }) {
  const [products, setProducts] = useState<ProductRow[] | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    http
      .get("/products", { params: { limit: 1000 } })
      .then(({ data }) => {
        const list = extractListItems(data) as ProductRow[];
        setProducts(list);
        setChecked(new Set(list.filter((p) => p.storeCategoryId === category._id).map((p) => p._id)));
      })
      .catch((e) => {
        toast.error(message(e, "Não foi possível carregar os produtos."));
        onClose();
      });
  }, [category._id, onClose]);

  async function save() {
    if (!products) return;
    const added = products.filter((p) => checked.has(p._id) && p.storeCategoryId !== category._id).map((p) => p._id);
    const removed = products.filter((p) => !checked.has(p._id) && p.storeCategoryId === category._id);
    setSaving(true);
    try {
      if (added.length) await http.post(`/store-categories/${category._id}/products`, { productIds: added });
      for (const p of removed) await http.patch(`/products/${p._id}`, { storeCategoryId: "" });
      toast.success("Produtos atualizados.");
      onClose();
    } catch (e) {
      toast.error(message(e, "Não foi possível salvar."));
    } finally {
      setSaving(false);
    }
  }

  const visible = (products ?? []).filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div role="dialog" aria-modal="true" aria-label={`Produtos de ${category.name}`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--card-bg)] rounded-xl w-full max-w-md max-h-[85vh] flex flex-col p-4 gap-3">
        <h2 className="font-semibold" style={{ color: lmfitTokens.text }}>Produtos de {category.name}</h2>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Buscar produto"
          placeholder="Buscar produto"
          className="min-h-10 border rounded-lg px-3 text-sm bg-transparent"
          style={{ borderColor: lmfitTokens.border, color: lmfitTokens.text }}
        />
        <ul className="flex-1 overflow-y-auto">
          {products === null ? <li className="text-sm" style={{ color: lmfitTokens.textMuted }}>Carregando…</li> : null}
          {visible.map((p) => (
            <li key={p._id}>
              <label className="flex items-center gap-3 min-h-10 text-sm" style={{ color: lmfitTokens.text }}>
                <input
                  type="checkbox"
                  checked={checked.has(p._id)}
                  onChange={(e) => {
                    const next = new Set(checked);
                    if (e.target.checked) next.add(p._id);
                    else next.delete(p._id);
                    setChecked(next);
                  }}
                />
                {p.name}
              </label>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-10 rounded-lg border text-sm" style={{ borderColor: lmfitTokens.border, color: lmfitTokens.text }}>
            Cancelar
          </button>
          <button type="button" onClick={save} disabled={saving || !products} className="flex-1 min-h-10 rounded-lg text-sm text-white disabled:opacity-50" style={{ backgroundColor: lmfitTokens.primary }}>
            {saving ? "Salvando…" : `Salvar (${checked.size})`}
          </button>
        </div>
      </div>
    </div>
  );
}
