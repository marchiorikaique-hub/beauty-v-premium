"use client";

import { useEffect, useMemo, useState } from "react";
import { useCart } from "./CartProvider";
import { cartWhatsappLink, type CheckoutInfo } from "@/lib/cart";
import { formatBRL } from "@/lib/format";
import type { ShippingOption } from "@/lib/types";
import { BagHeart, Sparkle, WhatsApp } from "../icons";
import { OrderSuccess } from "./OrderSuccess";

const STORAGE_KEY = "bv-checkout-v1";

interface Address {
  cep: string;
  street: string;
  district: string;
  city: string;
  uf: string;
}

interface Saved {
  name: string;
  cep: string;
  number: string;
  complement: string;
}

const maskCep = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

function priceLabel(o: ShippingOption) {
  if (o.priceCents == null) return "A combinar";
  if (o.priceCents === 0) return "Grátis";
  return formatBRL(o.priceCents);
}

/** Fechamento do pedido: entrega (combinar, retirar ou frete calculado) e dados, e o pedido vai pro WhatsApp. */
export function Checkout() {
  const cart = useCart();
  const { rows, cents, unpriced, ready } = cart;
  const live = rows.filter((r) => r.available);

  const [saved, setSaved] = useState<Saved>({ name: "", cep: "", number: "", complement: "" });
  const [address, setAddress] = useState<Address | null>(null);
  const [street, setStreet] = useState("");
  const [district, setDistrict] = useState("");
  const [options, setOptions] = useState<ShippingOption[]>([]);
  const [choice, setChoice] = useState<string>("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [cepError, setCepError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState<{ code: string | null; url: string; total: number; items: number; delivery: string; pending: boolean } | null>(null);

  // lembra nome, CEP e número da última compra (só neste aparelho)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setSaved((s) => ({ ...s, ...(JSON.parse(raw) as Partial<Saved>) }));
    } catch {
      /* sem armazenamento: começa em branco */
    }
  }, []);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      /* ignora */
    }
  }, [saved]);

  const itemsKey = live.map((r) => `${r.productId}:${r.qty}`).join(",");
  // carrinho mudou: o frete precisa ser recalculado
  useEffect(() => {
    setOptions([]);
    setChoice("");
  }, [itemsKey]);

  const delivery = options.find((o) => o.id === choice) ?? null;
  const shipCents = delivery?.priceCents ?? 0;
  const pending = unpriced > 0 || (delivery != null && delivery.priceCents == null);

  async function quote() {
    const cep = saved.cep.replace(/\D/g, "");
    if (cep.length !== 8) {
      setCepError("Digite o CEP com 8 números.");
      return;
    }
    setLoading(true);
    setCepError("");
    setOptions([]);
    setChoice("");
    try {
      const res = await fetch("/api/frete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cep, items: live.map((r) => ({ productId: r.productId, qty: r.qty })) }),
      });
      const data = (await res.json()) as { error?: string; address?: Address; options?: ShippingOption[] };
      if (!res.ok || !data.address || !data.options) {
        setCepError(data.error ?? "Não deu pra calcular agora. Tenta de novo.");
        return;
      }
      setAddress(data.address);
      setStreet(data.address.street);
      setDistrict(data.address.district);
      setOptions(data.options);
      if (data.options.length === 1) setChoice(data.options[0]!.id);
    } catch {
      setCepError("Sem conexão. Confere a internet e tenta de novo.");
    } finally {
      setLoading(false);
    }
  }

  const info: CheckoutInfo | null = useMemo(() => {
    if (!delivery) return null;
    return {
      name: saved.name.trim(),
      delivery,
      address:
        delivery.needsAddress && address
          ? {
              cep: address.cep,
              street: street.trim(),
              number: saved.number.trim(),
              complement: saved.complement.trim(),
              district: district.trim(),
              city: address.city,
              uf: address.uf,
            }
          : undefined,
      note: note.trim() || undefined,
    };
  }, [delivery, saved, address, street, district, note]);

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!delivery) e.delivery = "Calcule o frete pelo CEP e escolha como quer receber.";
    if (saved.name.trim().length < 2) e.name = "Diga seu nome pra gente saber de quem é o pedido.";
    if (delivery?.needsAddress) {
      if (!street.trim()) e.street = "Informe a rua.";
      if (!saved.number.trim()) e.number = "Informe o número (ou S/N).";
    }
    setErrors(e);
    if (Object.keys(e).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"], [data-error]')?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return false;
    }
    return true;
  }

  async function send() {
    if (!validate() || !info || !address) return;
    setFormError("");
    setSending(true);
    // abre a aba já no clique (senão o navegador do celular bloqueia), e manda pro WhatsApp quando tiver o código
    const tab = window.open("", "_blank");
    let code: string | null = null;
    try {
      const res = await fetch("/api/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: info.name,
          cep: address.cep,
          deliveryId: info.delivery.id,
          street,
          number: saved.number,
          complement: saved.complement,
          district,
          note,
          items: live.map((r) => ({ productId: r.productId, variant: r.variant, qty: r.qty })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
      if (res.ok && data.code) code = data.code;
      else if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        tab?.close();
        setFormError(data.error ?? "Confere os dados e tenta de novo.");
        setSending(false);
        return;
      }
    } catch {
      /* sem internet pro registro: o pedido segue pelo WhatsApp mesmo assim, só sem código */
    }
    const url = cartWhatsappLink(cart.whatsapp, rows, { ...info, code: code ?? undefined });
    if (tab) tab.location.href = url;
    else window.location.href = url;
    setDone({
      code,
      url,
      total: cents + shipCents,
      items: live.reduce((n, r) => n + r.qty, 0),
      delivery: info.delivery.name,
      pending,
    });
    setSending(false);
  }

  if (!ready) return <div className="min-h-[60vh]" />;

  if (live.length === 0 && !done) {
    return (
      <div className="shell flex min-h-[60vh] flex-col items-center justify-center gap-4 py-16 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-champagne-soft text-vinho">
          <BagHeart size={28} />
        </span>
        <h1 className="title-caps text-[1.8rem] text-ink">Seu carrinho está vazio</h1>
        <p className="max-w-xs text-sm text-espresso/75">Escolha os queridinhos no catálogo e volta aqui pra fechar o pedido.</p>
        <a href="/#catalogo" className="btn btn-primary btn-caps mt-2">
          Ver catálogo
        </a>
      </div>
    );
  }

  const field = "w-full rounded-xl border border-espresso/15 bg-cream px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-taupe-deep focus:border-vinho focus:outline-none aria-[invalid=true]:border-danger";

  return (
    <div className="shell pb-16 pt-6 sm:pb-24 sm:pt-10">
      <h1 className="title-caps text-[1.7rem] text-ink sm:text-[2.4rem]">Finalizar pedido</h1>
      <p className="mt-1 text-sm text-espresso/75">Escolha como quer receber. O pedido vai prontinho pro nosso WhatsApp.</p>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[1fr_24rem] lg:gap-8">
        <div className="flex flex-col gap-5">
          {/* entrega */}
          <section className="rounded-2xl border border-gold/20 bg-cream p-4 shadow-[var(--shadow-card)] sm:p-6" aria-labelledby="ck-entrega">
            <h2 id="ck-entrega" className="title-caps text-xl text-ink">
              1. Entrega
            </h2>
            <label htmlFor="ck-cep" className="mt-4 block text-sm font-medium text-espresso">
              CEP de entrega
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="ck-cep"
                inputMode="numeric"
                autoComplete="postal-code"
                className={`${field} max-w-[11rem] tabular-nums`}
                value={maskCep(saved.cep)}
                onChange={(e) => setSaved({ ...saved, cep: e.target.value.replace(/\D/g, "").slice(0, 8) })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void quote();
                  }
                }}
                placeholder="00000-000"
                aria-invalid={!!cepError || undefined}
              />
              <button type="button" onClick={() => void quote()} disabled={loading} className="btn btn-primary btn-caps shrink-0 !px-5 !py-2.5">
                {loading ? "Calculando..." : "Calcular"}
              </button>
            </div>
            {cepError && <p className="mt-2 text-sm text-danger">{cepError}</p>}
            <a
              href="https://buscacepinter.correios.com.br/app/endereco/index.php"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-xs text-taupe-deep underline underline-offset-2 hover:text-vinho"
            >
              Não sei meu CEP
            </a>

            {address && options.length > 0 && (
              <div className="mt-4" data-error={errors.delivery ? "" : undefined}>
                <p className="text-sm text-espresso/80">
                  Entrega em <strong className="font-semibold text-ink">{address.city}/{address.uf}</strong>
                  {address.district ? `, ${address.district}` : ""}
                </p>
                <ul className="mt-3 flex flex-col gap-2.5" role="radiogroup" aria-label="Como quer receber">
                  {options.map((o) => {
                    const on = choice === o.id;
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => {
                            setChoice(o.id);
                            setErrors((e) => ({ ...e, delivery: "" }));
                          }}
                          className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                            on ? "border-vinho bg-champagne-soft/60" : "border-espresso/12 hover:border-vinho/50"
                          }`}
                        >
                          <span
                            aria-hidden
                            className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-vinho" : "border-espresso/30"}`}
                          >
                            {on && <span className="h-2.5 w-2.5 rounded-full bg-vinho" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="font-semibold text-ink">{o.name}</span>
                              <span className={`shrink-0 text-sm font-semibold ${o.priceCents == null ? "text-espresso/70" : "text-ink"}`}>
                                {priceLabel(o)}
                              </span>
                            </span>
                            {o.days != null && (
                              <span className="mt-0.5 block text-sm text-vinho">
                                Chega em até {o.days} {o.days === 1 ? "dia útil" : "dias úteis"}
                              </span>
                            )}
                            {o.note && <span className="mt-0.5 block text-[0.82rem] leading-snug text-espresso/70">{o.note}</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {errors.delivery && <p className="mt-2 text-sm text-danger">{errors.delivery}</p>}
          </section>

          {/* dados */}
          <section className="rounded-2xl border border-gold/20 bg-cream p-4 shadow-[var(--shadow-card)] sm:p-6" aria-labelledby="ck-dados">
            <h2 id="ck-dados" className="title-caps text-xl text-ink">
              2. Seus dados
            </h2>
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="ck-name" className="block text-sm font-medium text-espresso">
                  Nome
                </label>
                <input
                  id="ck-name"
                  autoComplete="name"
                  className={`${field} mt-1.5`}
                  value={saved.name}
                  onChange={(e) => setSaved({ ...saved, name: e.target.value.slice(0, 80) })}
                  placeholder="Como você se chama"
                  aria-invalid={!!errors.name || undefined}
                />
                {errors.name && <p className="mt-1 text-sm text-danger">{errors.name}</p>}
              </div>

              {delivery?.needsAddress && address && (
                <>
                  <div className="sm:col-span-2">
                    <label htmlFor="ck-street" className="block text-sm font-medium text-espresso">
                      Rua
                    </label>
                    <input
                      id="ck-street"
                      autoComplete="address-line1"
                      className={`${field} mt-1.5`}
                      value={street}
                      onChange={(e) => setStreet(e.target.value.slice(0, 120))}
                      aria-invalid={!!errors.street || undefined}
                    />
                    {errors.street && <p className="mt-1 text-sm text-danger">{errors.street}</p>}
                  </div>
                  <div>
                    <label htmlFor="ck-number" className="block text-sm font-medium text-espresso">
                      Número
                    </label>
                    <input
                      id="ck-number"
                      inputMode="numeric"
                      className={`${field} mt-1.5`}
                      value={saved.number}
                      onChange={(e) => setSaved({ ...saved, number: e.target.value.slice(0, 12) })}
                      aria-invalid={!!errors.number || undefined}
                    />
                    {errors.number && <p className="mt-1 text-sm text-danger">{errors.number}</p>}
                  </div>
                  <div>
                    <label htmlFor="ck-comp" className="block text-sm font-medium text-espresso">
                      Complemento <span className="font-normal text-taupe-deep">(opcional)</span>
                    </label>
                    <input
                      id="ck-comp"
                      autoComplete="address-line2"
                      className={`${field} mt-1.5`}
                      value={saved.complement}
                      onChange={(e) => setSaved({ ...saved, complement: e.target.value.slice(0, 60) })}
                      placeholder="Apto, bloco, referência"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="ck-district" className="block text-sm font-medium text-espresso">
                      Bairro
                    </label>
                    <input
                      id="ck-district"
                      className={`${field} mt-1.5`}
                      value={district}
                      onChange={(e) => setDistrict(e.target.value.slice(0, 80))}
                    />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <label htmlFor="ck-note" className="block text-sm font-medium text-espresso">
                  Observação <span className="font-normal text-taupe-deep">(opcional)</span>
                </label>
                <textarea
                  id="ck-note"
                  rows={2}
                  className={`${field} mt-1.5`}
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 300))}
                  placeholder="Ex.: prefiro receber depois das 18h, ponto de metrô..."
                />
              </div>
            </div>
          </section>
        </div>

        {/* resumo */}
        <aside className="rounded-2xl border border-gold/20 bg-cream p-4 shadow-[var(--shadow-card)] sm:p-6 lg:sticky lg:top-28" aria-labelledby="ck-resumo">
          <div className="flex items-baseline justify-between">
            <h2 id="ck-resumo" className="title-caps text-xl text-ink">
              Seu pedido
            </h2>
            <button type="button" onClick={() => cart.setOpen(true)} className="text-sm font-medium text-vinho hover:underline">
              Editar
            </button>
          </div>
          <ul className="mt-3 flex flex-col divide-y divide-espresso/8">
            {live.map((r) => (
              <li key={`${r.productId}-${r.variant}`} className="flex items-center gap-3 py-2.5">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-champagne-soft">
                  {r.image && <img src={r.image} alt="" className="h-full w-full object-contain p-1" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-sm font-medium text-ink">{r.product.name}</span>
                  <span className="block text-xs text-espresso/70">
                    {r.qty}x{r.variant ? ` · ${r.variant}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-medium text-ink">{r.lineCents == null ? "A confirmar" : formatBRL(r.lineCents)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 flex flex-col gap-1.5 border-t border-espresso/10 pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-espresso/80">Produtos</dt>
              <dd className="font-medium text-ink">{unpriced > 0 && cents === 0 ? "A confirmar" : formatBRL(cents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-espresso/80">Entrega</dt>
              <dd className="font-medium text-ink">{delivery ? priceLabel(delivery) : "Calcule pelo CEP"}</dd>
            </div>
            <div className="mt-1 flex items-baseline justify-between border-t border-espresso/10 pt-2.5">
              <dt className="font-semibold text-ink">{pending ? "Total parcial" : "Total"}</dt>
              <dd className="text-2xl font-semibold text-ink">{formatBRL(cents + shipCents)}</dd>
            </div>
          </dl>
          {pending && <p className="mt-1 text-xs text-espresso/70">O que está "a combinar" a gente confirma no WhatsApp antes de você pagar.</p>}

          {formError && (
            <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {formError}
            </p>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={() => void send()}
            className="btn btn-primary btn-caps mt-5 w-full py-4"
          >
            <WhatsApp size={19} />
            {sending ? "Enviando..." : "Enviar pedido no WhatsApp"}
          </button>
          <p className="mt-3 flex items-start gap-2 text-xs text-espresso/70">
            <Sparkle size={12} className="mt-0.5 shrink-0 text-gold" />
            Pagamento por Pix ou cartão, combinado com a gente no WhatsApp.
          </p>
        </aside>
      </div>
      {done && (
        <OrderSuccess
          code={done.code}
          name={saved.name}
          items={done.items}
          deliveryName={done.delivery}
          totalCents={done.total}
          pending={done.pending}
          whatsappUrl={done.url}
          onDone={() => {
            cart.clear();
            window.location.href = "/";
          }}
        />
      )}
    </div>
  );
}
