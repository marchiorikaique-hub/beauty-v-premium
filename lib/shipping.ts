import { tableQuote } from "./freight-table";
import type { ShippingOption, ShippingSettings } from "./types";

// Frete da loja. A dona entrega pessoalmente em São Paulo (combinado ou retirada) e manda pro
// resto do Brasil pelo SuperFrete (Correios e transportadoras). O token do SuperFrete fica só
// no servidor, na variável SUPERFRETE_TOKEN; sem ele o site oferece "frete calculado no WhatsApp".

export interface Address {
  cep: string;
  street: string;
  district: string;
  city: string;
  uf: string;
}

export const onlyCep = (v: string) => v.replace(/\D/g, "").slice(0, 8);

/** Cidade de São Paulo (capital): faixas de CEP 01000-000 a 05999-999 e 08000-000 a 08499-999. */
export function isSaoPauloCapital(cep: string): boolean {
  const n = Number(onlyCep(cep));
  return (n >= 1000000 && n <= 5999999) || (n >= 8000000 && n <= 8499999);
}

async function fetchJson(url: string, init: RequestInit, ms: number): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

/** Endereço pelo CEP (ViaCEP). null = CEP não existe. */
export async function lookupCep(cep: string): Promise<Address | null> {
  const clean = onlyCep(cep);
  const data = (await fetchJson(`https://viacep.com.br/ws/${clean}/json/`, {}, 6000)) as Record<string, unknown>;
  if (!data || data.erro) return null;
  return {
    cep: clean,
    street: String(data.logradouro ?? ""),
    district: String(data.bairro ?? ""),
    city: String(data.localidade ?? ""),
    uf: String(data.uf ?? ""),
  };
}

export function superfreteReady(s: ShippingSettings): boolean {
  return !!process.env.SUPERFRETE_TOKEN && /^\d{8}$/.test(s.originCep);
}

interface SuperfreteService {
  id?: number | string;
  name?: string;
  price?: number | string;
  delivery_time?: number | string;
  has_error?: boolean;
  error?: unknown;
  company?: { name?: string };
}

/** Cotação no SuperFrete (PAC, SEDEX, Mini Envios, Jadlog, Loggi). Vazio se não deu. */
export async function superfreteQuote(
  s: ShippingSettings,
  toCep: string,
  items: number,
  insuranceCents: number,
): Promise<ShippingOption[]> {
  if (!superfreteReady(s) || items < 1) return [];
  const base = process.env.SUPERFRETE_API_URL || "https://api.superfrete.com";
  const payload = {
    from: { postal_code: s.originCep },
    to: { postal_code: onlyCep(toCep) },
    services: "1,2,3,17,31",
    options: {
      own_hand: false,
      receipt: false,
      insurance_value: Math.round(insuranceCents) / 100,
      use_insurance_value: false,
    },
    products: [
      {
        quantity: items,
        weight: Math.max(0.01, s.itemWeightG / 1000),
        height: s.itemHeightCm,
        width: s.itemWidthCm,
        length: s.itemLengthCm,
      },
    ],
  };
  const data = await fetchJson(
    `${base.replace(/\/+$/, "")}/api/v0/calculator`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${process.env.SUPERFRETE_TOKEN}`,
        "User-Agent": "Beauty V Premium (beautyvpremium.com.br)",
      },
      body: JSON.stringify(payload),
    },
    12000,
  );
  const list = Array.isArray(data) ? (data as SuperfreteService[]) : [];
  return list
    .filter((o) => !o.has_error && !o.error && o.price != null && Number(o.price) > 0)
    .map((o) => {
      const days = o.delivery_time == null ? null : Math.round(Number(o.delivery_time));
      const company = o.company?.name ? ` · ${o.company.name}` : "";
      return {
        id: `sf-${o.id ?? o.name}`,
        kind: "carrier" as const,
        name: `${String(o.name ?? "Frete")}${company}`,
        priceCents: Math.round(Number(o.price) * 100),
        days: days != null && Number.isFinite(days) ? days : null,
        note: "Enviado pela loja, com código de rastreio.",
        needsAddress: true,
      };
    })
    .sort((a, b) => (a.priceCents ?? 0) - (b.priceCents ?? 0));
}

/** Todas as formas de entrega pra esse endereço, na ordem que aparecem pra cliente. */
export async function shippingOptions(
  s: ShippingSettings,
  address: Address,
  items: number,
  insuranceCents: number,
): Promise<ShippingOption[]> {
  const out: ShippingOption[] = [];
  if (s.localEnabled && isSaoPauloCapital(address.cep)) {
    out.push({
      id: "local",
      kind: "local",
      name: "Combinar a entrega",
      priceCents: null,
      days: null,
      note: s.localText,
      needsAddress: true,
    });
  }
  if (s.pickupEnabled && address.uf === "SP") {
    out.push({ id: "pickup", kind: "pickup", name: "Retirar com a gente", priceCents: 0, days: null, note: s.pickupText, needsAddress: false });
  }
  let carriers: ShippingOption[] = [];
  try {
    carriers = await superfreteQuote(s, address.cep, items, insuranceCents);
  } catch (err) {
    console.error("[frete] superfrete falhou:", err instanceof Error ? err.message : err);
  }
  // sem SuperFrete conectado (ou fora do ar): tabela de referência, pra cliente já ver o total com frete
  if (!carriers.length) carriers = tableQuote(address.uf, address.cep, (items * s.itemWeightG) / 1000);
  if (carriers.length) out.push(...carriers);
  else {
    out.push({
      id: "quote",
      kind: "quote",
      name: "Correios ou transportadora",
      priceCents: null,
      days: null,
      note: "A gente calcula o frete pro seu endereço e te passa no WhatsApp antes de fechar.",
      needsAddress: true,
    });
  }
  return out;
}
