import type { ShippingOption } from "./types";

// Tabela de referência de frete dos Correios com o desconto do SuperFrete, saindo da capital de SP.
// Coletada em 11/10/2026 na calculadora pública do SuperFrete (caixa 4x11x16 cm), por estado
// (capitais) e faixa de peso. Serve enquanto a conta do SuperFrete da loja não está conectada;
// com o token, o site usa a cotação ao vivo. Interior pode variar um pouco: a dona confirma no WhatsApp.

type Tier = "spMetro" | "spInterior" | "t2" | "t3" | "t4" | "t5";

/** preço em centavos por faixa de peso: [até 0,3 kg, até 1 kg, até 2 kg] */
const PRICES: Record<Tier, { pac: [number, number, number]; sedex: [number, number, number]; mini: number }> = {
  spMetro: { pac: [1547, 1841, 1940], sedex: [995, 1195, 1499], mini: 1200 },
  spInterior: { pac: [1547, 1841, 1940], sedex: [1902, 2285, 2866], mini: 1200 },
  t2: { pac: [1842, 2192, 2409], sedex: [2888, 3130, 3773], mini: 1430 },
  t3: { pac: [2064, 2456, 2698], sedex: [4043, 4381, 5285], mini: 1601 },
  t4: { pac: [2302, 2742, 3012], sedex: [5198, 5635, 6795], mini: 1787 },
  t5: { pac: [2762, 3288, 3614], sedex: [6065, 6575, 7925], mini: 2144 },
};

/** estado → faixa de preço e prazos (dias úteis) do PAC e do SEDEX */
const UF: Record<string, { tier: Tier; pac: number; sedex: number }> = {
  SP: { tier: "spMetro", pac: 5, sedex: 1 },
  RJ: { tier: "t2", pac: 5, sedex: 1 },
  MG: { tier: "t2", pac: 5, sedex: 1 },
  ES: { tier: "t2", pac: 6, sedex: 2 },
  PR: { tier: "t2", pac: 5, sedex: 1 },
  SC: { tier: "t2", pac: 5, sedex: 1 },
  RS: { tier: "t2", pac: 5, sedex: 1 },
  DF: { tier: "t2", pac: 5, sedex: 1 },
  GO: { tier: "t2", pac: 6, sedex: 2 },
  MS: { tier: "t2", pac: 6, sedex: 2 },
  BA: { tier: "t3", pac: 6, sedex: 1 },
  MT: { tier: "t3", pac: 7, sedex: 3 },
  PE: { tier: "t4", pac: 6, sedex: 1 },
  CE: { tier: "t4", pac: 7, sedex: 1 },
  PA: { tier: "t4", pac: 8, sedex: 4 },
  TO: { tier: "t4", pac: 8, sedex: 2 },
  AL: { tier: "t5", pac: 7, sedex: 2 },
  SE: { tier: "t5", pac: 8, sedex: 2 },
  PB: { tier: "t5", pac: 7, sedex: 2 },
  RN: { tier: "t5", pac: 7, sedex: 2 },
  PI: { tier: "t5", pac: 7, sedex: 2 },
  MA: { tier: "t5", pac: 8, sedex: 4 },
  AM: { tier: "t5", pac: 20, sedex: 3 },
  RR: { tier: "t5", pac: 21, sedex: 3 },
  RO: { tier: "t5", pac: 8, sedex: 4 },
  AC: { tier: "t5", pac: 20, sedex: 5 },
  AP: { tier: "t5", pac: 14, sedex: 10 },
};

/** preço pra um peso: faixa da tabela; acima de 2 kg soma o que cada kg a mais custa */
function priceFor(row: [number, number, number], kg: number): number {
  if (kg <= 0.3) return row[0];
  if (kg <= 1) return row[1];
  if (kg <= 2) return row[2];
  const perKg = row[2] - row[1];
  return row[2] + Math.ceil(kg - 2) * perKg;
}

/** Frete pela tabela de referência. Vazio se o estado não for reconhecido ou o pacote passar de 10 kg. */
export function tableQuote(uf: string, cep: string, weightKg: number): ShippingOption[] {
  const info = UF[uf.toUpperCase()];
  if (!info || weightKg > 10) return [];
  // dentro de SP o SEDEX pro interior custa mais que pra Grande SP (CEP começando com 0)
  const tier: Tier = info.tier === "spMetro" && !cep.startsWith("0") ? "spInterior" : info.tier;
  const p = PRICES[tier];
  const note = "Correios, com código de rastreio.";
  const out: ShippingOption[] = [];
  if (weightKg <= 0.3) {
    out.push({ id: "tb-mini", kind: "carrier", name: "Mini Envios", priceCents: p.mini, days: info.pac + 3, note, needsAddress: true });
  }
  out.push(
    { id: "tb-pac", kind: "carrier", name: "PAC", priceCents: priceFor(p.pac, weightKg), days: info.pac, note, needsAddress: true },
    { id: "tb-sedex", kind: "carrier", name: "SEDEX", priceCents: priceFor(p.sedex, weightKg), days: info.sedex, note, needsAddress: true },
  );
  return out.sort((a, b) => (a.priceCents ?? 0) - (b.priceCents ?? 0));
}
