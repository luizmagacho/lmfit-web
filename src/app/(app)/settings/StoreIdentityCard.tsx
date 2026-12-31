"use client";

import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { http } from "@/lib/http";
import { useTenantStore } from "@/stores/useTenantStore";
import { lmfitTokens } from "@/theme/tokens";

export function StoreIdentityCard() {
  const tenant = useTenantStore((s) => s.tenant);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [movedTo, setMovedTo] = useState<string | null>(null);
  const [catalogTitle, setCatalogTitle] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(tenant?.name ?? "");
    setSlug(tenant?.slug ?? "");
    setCatalogTitle(tenant?.storefront?.catalogTitle ?? "");
  }, [tenant?.name, tenant?.slug, tenant?.storefront?.catalogTitle]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const nextSlug = slug.trim().toLowerCase();
    const changingAddress = Boolean(tenant?.slug) && nextSlug !== tenant?.slug;
    if (
      changingAddress &&
      !window.confirm(
        `Mudar o endereço da loja para ${nextSlug}.kivoni.com.br?\n\nO endereço atual continua funcionando. No novo, será preciso entrar de novo no painel.`,
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const { data } = await http.patch<{ name: string; slug: string; catalogTitle: string }>("/tenants/current/identity", {
        name: name.trim(),
        slug: nextSlug || undefined,
        catalogTitle: catalogTitle.trim(),
      });
      useTenantStore.setState((s) =>
        s.tenant
          ? { tenant: { ...s.tenant, name: data.name, slug: data.slug, storefront: { ...s.tenant.storefront, catalogTitle: data.catalogTitle } } }
          : s,
      );
      if (changingAddress) setMovedTo(data.slug);
      toast.success("Loja atualizada.");
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : (message ?? "Não foi possível salvar."));
    } finally {
      setSaving(false);
    }
  }

  const field = "w-full min-h-10 border rounded-lg px-3 text-sm bg-transparent";
  const style = { borderColor: lmfitTokens.border, color: lmfitTokens.text };

  return (
    <form onSubmit={save} className="rounded-2xl border bg-[var(--card-bg)] p-5 space-y-4" style={{ borderColor: lmfitTokens.border }}>
      <h2 className="text-lg font-semibold" style={{ color: lmfitTokens.text }}>Nome e endereço da loja</h2>
      <label className="block text-sm" style={{ color: lmfitTokens.text }}>
        Nome da loja
        <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} required className={`${field} mt-1`} style={style} />
      </label>
      <label className="block text-sm" style={{ color: lmfitTokens.text }}>
        Endereço da loja
        <span className="flex items-center gap-2 mt-1">
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""))}
            minLength={3}
            maxLength={40}
            required
            autoCapitalize="none"
            spellCheck={false}
            className={field}
            style={style}
          />
          <span className="text-sm whitespace-nowrap" style={{ color: lmfitTokens.textMuted }}>.kivoni.com.br</span>
        </span>
      </label>
      {movedTo ? (
        <p role="status" className="text-sm" style={{ color: lmfitTokens.text }}>
          Novo endereço:{" "}
          <a className="underline" href={`https://${movedTo}.kivoni.com.br/login`} target="_blank" rel="noreferrer">
            {movedTo}.kivoni.com.br
          </a>
          . O antigo continua funcionando.
        </p>
      ) : null}
      <label className="block text-sm" style={{ color: lmfitTokens.text }}>
        Título da página do catálogo
        <input value={catalogTitle} onChange={(e) => setCatalogTitle(e.target.value)} maxLength={40} placeholder="Catálogo (ou Lançamentos)" className={`${field} mt-1`} style={style} />
      </label>
      <button type="submit" disabled={saving || name.trim().length < 2} className="min-h-10 px-4 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ backgroundColor: lmfitTokens.primary }}>
        {saving ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
