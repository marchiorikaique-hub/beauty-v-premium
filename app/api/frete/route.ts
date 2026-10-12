import { clientIpFrom } from "@/lib/auth";
import { blockedFor, hit } from "@/lib/rate-limit";
import { getSettings, listPublicProducts } from "@/lib/repo";
import { lookupCep, onlyCep, shippingOptions } from "@/lib/shipping";

export const dynamic = "force-dynamic";

function error(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

/** Cotação de entrega do carrinho: { cep, items: [{ productId, qty }] }. */
export async function POST(req: Request) {
  const ip = clientIpFrom(req.headers);
  const key = `frete:${ip}`;
  if (blockedFor(key, 40, 10 * 60_000)) return error(429, "Muitas consultas seguidas. Espera um minutinho e tenta de novo.");
  hit(key);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return error(400, "Pedido inválido.");
  }
  const b = (body ?? {}) as { cep?: unknown; items?: unknown };
  const cep = onlyCep(String(b.cep ?? ""));
  if (cep.length !== 8) return error(400, "Digite o CEP com 8 números.");

  // quantidade e valor vêm do catálogo do servidor, nunca do navegador
  const catalog = new Map(listPublicProducts().map((p) => [p.id, p]));
  let items = 0;
  let insurance = 0;
  for (const it of Array.isArray(b.items) ? b.items.slice(0, 60) : []) {
    const id = Number((it as { productId?: unknown }).productId);
    const qty = Math.min(20, Math.max(0, Math.floor(Number((it as { qty?: unknown }).qty) || 0)));
    const p = catalog.get(id);
    if (!p || !p.inStock || qty < 1) continue;
    items += qty;
    insurance += (p.priceCents ?? 0) * qty;
  }
  if (items < 1) return error(400, "Seu carrinho está vazio.");

  let address;
  try {
    address = await lookupCep(cep);
  } catch {
    return error(502, "Não conseguimos consultar esse CEP agora. Tenta de novo em instantes.");
  }
  if (!address) return error(404, "Esse CEP não foi encontrado. Confere os números?");

  const options = await shippingOptions(getSettings().shipping, address, items, insurance);
  return Response.json({ address, options });
}
