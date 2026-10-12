"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSettingsAction } from "@/app/admin/actions";
import type { StoreSettings } from "@/lib/types";
import { formatPhoneBR } from "@/lib/format";
import { ArrowDown, ArrowUp, Close, ExternalLink, Plus, Sparkle, WhatsApp } from "../icons";
import { Switch } from "./Switch";
import { useToast } from "./Toast";

const maskCep = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

export function SettingsForm({ settings, superfrete }: { settings: StoreSettings; superfrete: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const initial = useMemo(
    () => ({
      ...settings,
      whatsapp: formatPhoneBR(settings.whatsapp),
      announcements: [...settings.announcements],
      shipping: { ...settings.shipping, originCep: maskCep(settings.shipping.originCep) },
    }),
    [settings],
  );
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  function setAnnouncement(i: number, value: string) {
    const list = [...form.announcements];
    list[i] = value;
    setForm({ ...form, announcements: list });
  }

  function moveAnnouncement(i: number, dir: -1 | 1) {
    const list = [...form.announcements];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j]!, list[i]!];
    setForm({ ...form, announcements: list });
  }

  function save() {
    start(async () => {
      const res = await saveSettingsAction(form);
      if (!res.ok) {
        setErrors(res.fields ?? {});
        toast(res.error, "error");
        return;
      }
      setErrors({});
      setSaved(form);
      toast(res.message ?? "Salvo.");
      router.refresh();
    });
  }

  const digits = form.whatsapp.replace(/\D/g, "");
  const testNumber = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-[1.75rem]">Loja</h1>
        <p className="mt-1 text-sm text-taupe-deep">
          Contato e avisos que aparecem no site inteiro. As frases e fotos da home ficam em{" "}
          <a href="/admin/inicio" className="font-medium text-vinho underline underline-offset-2">
            Página inicial
          </a>
          .
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) save();
        }}
        className="flex flex-col gap-5"
        noValidate
      >
        <section className="adm-card flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="s-contato">
          <h2 id="s-contato" className="text-lg">
            Contato
          </h2>
          <div>
            <label htmlFor="s-wa" className="adm-label">
              WhatsApp de vendas <span className="text-danger">*</span>
            </label>
            <div className="flex gap-2">
              <input
                id="s-wa"
                type="tel"
                inputMode="tel"
                className="adm-input"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                onBlur={() => setForm((f) => ({ ...f, whatsapp: formatPhoneBR(f.whatsapp) }))}
                placeholder="(11) 99999-9999"
                aria-invalid={!!errors.whatsapp || undefined}
              />
              <a
                href={`https://wa.me/${testNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm shrink-0"
                title="Abrir esse número no WhatsApp pra testar"
              >
                <WhatsApp size={17} />
                Testar
              </a>
            </div>
            {errors.whatsapp ? (
              <p className="adm-error">{errors.whatsapp}</p>
            ) : (
              <p className="adm-help">Todos os botões “Comprar no WhatsApp” da loja abrem conversa com esse número.</p>
            )}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="s-ig" className="adm-label">
                Instagram
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-espresso/60">@</span>
                <input
                  id="s-ig"
                  className="adm-input !pl-8"
                  value={form.instagram}
                  onChange={(e) => setForm({ ...form, instagram: e.target.value.replace(/^@+/, "") })}
                  placeholder="beauty_vpremium"
                  aria-invalid={!!errors.instagram || undefined}
                />
              </div>
              {errors.instagram && <p className="adm-error">{errors.instagram}</p>}
            </div>
            <div>
              <label htmlFor="s-city" className="adm-label">
                Cidade
              </label>
              <input
                id="s-city"
                className="adm-input"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="São Paulo, SP"
                aria-invalid={!!errors.city || undefined}
              />
              {errors.city ? <p className="adm-error">{errors.city}</p> : <p className="adm-help">Aparece no rodapé.</p>}
            </div>
          </div>
        </section>

        <section className="adm-card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="s-avisos">
          <div>
            <h2 id="s-avisos" className="text-lg">
              Barra de avisos
            </h2>
            <p className="adm-help !mt-1">As frases que passam na faixa vinho do topo do site.</p>
          </div>

          <div className="overflow-hidden rounded-xl bg-vinho py-2.5 text-champagne-soft" aria-hidden>
            <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap px-4 text-[0.7rem] font-medium uppercase tracking-[0.2em]">
              {form.announcements.filter(Boolean).map((a, i) => (
                <span key={i} className="flex items-center gap-3">
                  {a}
                  <Sparkle size={10} className="text-gold-soft" />
                </span>
              ))}
            </div>
          </div>

          <ol className="flex flex-col gap-2">
            {form.announcements.map((a, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <input
                  className="adm-input"
                  value={a}
                  onChange={(e) => setAnnouncement(i, e.target.value)}
                  aria-label={`Frase ${i + 1}`}
                  aria-invalid={!!errors[`announcements.${i}`] || undefined}
                  maxLength={60}
                />
                <button type="button" className="icon-btn hidden shrink-0 sm:inline-flex" onClick={() => moveAnnouncement(i, -1)} disabled={i === 0} aria-label={`Subir frase ${i + 1}`}>
                  <ArrowUp size={17} />
                </button>
                <button
                  type="button"
                  className="icon-btn hidden shrink-0 sm:inline-flex"
                  onClick={() => moveAnnouncement(i, 1)}
                  disabled={i === form.announcements.length - 1}
                  aria-label={`Descer frase ${i + 1}`}
                >
                  <ArrowDown size={17} />
                </button>
                <button
                  type="button"
                  className="icon-btn shrink-0 hover:!text-danger"
                  onClick={() => setForm({ ...form, announcements: form.announcements.filter((_, idx) => idx !== i) })}
                  disabled={form.announcements.length === 1}
                  aria-label={`Remover frase ${i + 1}`}
                >
                  <Close size={17} />
                </button>
              </li>
            ))}
          </ol>
          {(errors.announcements || Object.keys(errors).some((k) => k.startsWith("announcements."))) && (
            <p className="adm-error">
              {errors.announcements ?? Object.entries(errors).find(([k]) => k.startsWith("announcements."))?.[1]}
            </p>
          )}
          {form.announcements.length < 8 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm self-start"
              onClick={() => setForm({ ...form, announcements: [...form.announcements, ""] })}
            >
              <Plus size={17} />
              Adicionar frase
            </button>
          )}
        </section>

        <section className="adm-card flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="s-entrega">
          <div>
            <h2 id="s-entrega" className="text-lg">
              Entrega e frete
            </h2>
            <p className="adm-help !mt-1">
              No fechamento do pedido a cliente digita o CEP e escolhe como receber. O pedido chega no seu WhatsApp com o
              endereço e a entrega escolhida.
            </p>
          </div>

          <div className={`rounded-xl px-4 py-3 text-sm ${superfrete ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
            {superfrete
              ? "SuperFrete conectado: PAC, SEDEX e transportadoras aparecem com preço e prazo."
              : form.shipping.originCep.replace(/\D/g, "").length === 8
                ? "Falta conectar a sua conta do SuperFrete. Enquanto isso, fora de São Paulo aparece “frete calculado no WhatsApp”."
                : "Preencha o CEP de onde sai o pacote e conecte o SuperFrete pra calcular o frete dos Correios automaticamente."}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="s-cep" className="adm-label">
                CEP de onde sai o pacote
              </label>
              <input
                id="s-cep"
                inputMode="numeric"
                className="adm-input tabular-nums"
                value={form.shipping.originCep}
                onChange={(e) => setForm({ ...form, shipping: { ...form.shipping, originCep: maskCep(e.target.value) } })}
                placeholder="00000-000"
                aria-invalid={!!errors["shipping.originCep"] || undefined}
              />
              {errors["shipping.originCep"] ? (
                <p className="adm-error">{errors["shipping.originCep"]}</p>
              ) : (
                <p className="adm-help">Usado só pro cálculo do frete. Não aparece no site.</p>
              )}
            </div>
            <div>
              <span className="adm-label">Pacote padrão por produto</span>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    ["itemWeightG", "Peso (g)"],
                    ["itemHeightCm", "Alt. (cm)"],
                    ["itemWidthCm", "Larg. (cm)"],
                    ["itemLengthCm", "Comp. (cm)"],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="block">
                    <span className="mb-1 block text-xs text-taupe-deep">{label}</span>
                    <input
                      inputMode="numeric"
                      className="adm-input !px-2.5 tabular-nums"
                      value={String(form.shipping[k])}
                      onChange={(e) =>
                        setForm({ ...form, shipping: { ...form.shipping, [k]: Number(e.target.value.replace(/\D/g, "").slice(0, 5)) || 0 } })
                      }
                      aria-invalid={!!errors[`shipping.${k}`] || undefined}
                    />
                  </label>
                ))}
              </div>
              <p className="adm-help">Média de um produto embalado. Os Correios cobram pelo peso e pelo tamanho.</p>
            </div>
          </div>

          <div className="divide-y divide-espresso/8 rounded-xl border border-espresso/10 px-4">
            <div className="py-3">
              <Switch
                checked={form.shipping.localEnabled}
                onChange={(v) => setForm({ ...form, shipping: { ...form.shipping, localEnabled: v } })}
                label="Combinar entrega na cidade de São Paulo"
                description="Pra CEP da capital aparece “Combinar a entrega” (Uber, metrô ou você leva), com valor combinado no WhatsApp."
              />
              {form.shipping.localEnabled && (
                <textarea
                  className="adm-input mt-2 !min-h-[4rem]"
                  rows={2}
                  value={form.shipping.localText}
                  onChange={(e) => setForm({ ...form, shipping: { ...form.shipping, localText: e.target.value } })}
                  aria-label="Texto da entrega combinada"
                  maxLength={240}
                />
              )}
            </div>
            <div className="py-3">
              <Switch
                checked={form.shipping.pickupEnabled}
                onChange={(v) => setForm({ ...form, shipping: { ...form.shipping, pickupEnabled: v } })}
                label="Retirada"
                description="Pra CEP do estado de São Paulo aparece “Retirar com a gente”, sem custo."
              />
              {form.shipping.pickupEnabled && (
                <textarea
                  className="adm-input mt-2 !min-h-[4rem]"
                  rows={2}
                  value={form.shipping.pickupText}
                  onChange={(e) => setForm({ ...form, shipping: { ...form.shipping, pickupText: e.target.value } })}
                  aria-label="Texto da retirada"
                  maxLength={240}
                />
              )}
            </div>
          </div>
        </section>

        <div className="sticky bottom-20 z-30 -mx-4 flex items-center justify-between gap-3 border-t border-espresso/10 bg-offwhite/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:bottom-0 lg:mx-0 lg:rounded-2xl lg:border lg:px-5">
          <a href="/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-vinho">
            Ver a loja
            <ExternalLink size={15} />
          </a>
          <button type="submit" className="btn btn-primary btn-sm min-w-[9rem]" disabled={pending || !dirty}>
            {pending ? "Salvando..." : dirty ? "Salvar" : "Tudo salvo"}
          </button>
        </div>
      </form>
    </div>
  );
}
