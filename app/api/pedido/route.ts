import { clientIpFrom } from "@/lib/auth";
import { blockedFor, hit } from "@/lib/rate-limit";
import { createOrder, getSettings, listPublicProducts } from "@/lib/repo";
import { lookupCep, onlyCep, shippingOptions } from "@/lib/shipping";
import type { OrderItem } from "@/lib/types";

export const dynamic = "force-dynamic";

function error(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const host = new URL(origin).host;
    return [req.headers.get("host"), req.headers.get("x-forwarded-host")].filter(Boolean).includes(host);
  } catch {
    return false;
  }
}

/**
 * Registra o pedido e devolve o código (ex.: BV-K7Q2M) que vai na mensagem do WhatsApp.
 * Preço dos produtos e do frete são recalculados aqui: o navegador só manda o que foi escolhido.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return error(403, "Pedido bloqueado.");
  const key = `pedido:${clientIpFrom(req.headers)}`;
  if (blockedFor(key, 12, 10 * 60_000)) return error(429, "Muitos pedidos seguidos. Espera um minutinho.");
  hit(key);

  let b: Record<string, unknown>;
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    return error(400, "Pedido inválido.");
  }

  const name = clean(b.name, 80);
  if (name.length < 2) return error(400, "Diga seu nome pra gente saber de quem é o pedido.");
  const cep = onlyCep(String(b.cep ?? ""));
  if (cep.length !== 8) return error(400, "CEP inválido.");

  const catalog = new Map(listPublicProducts().map((p) => [p.id, p]));
  const items: OrderItem[] = [];
  let count = 0;
  let subtotal = 0;
  let unpriced = 0;
  let insurance = 0;
  for (const raw of Array.isArray(b.items) ? b.items.slice(0, 60) : []) {
    const it = raw as { productId?: unknown; variant?: unknown; qty?: unknown };
    const p = catalog.get(Number(it.productId));
    const qty = Math.min(20, Math.max(0, Math.floor(Number(it.qty) || 0)));
    const variant = clean(it.variant, 48);
    if (!p || !p.inStock || qty < 1) continue;
    if (variant ? !p.variants.some((v) => v.name === variant && v.inStock) : p.variants.length > 0) continue;
    items.push({ productId: p.id, name: p.name, variant, qty, unitCents: p.priceCents });
    count += qty;
    if (p.priceCents == null) unpriced += 1;
    else {
      subtotal += p.priceCents * qty;
      insurance += p.priceCents * qty;
    }
  }
  if (!items.length) return error(400, "Seu carrinho está vazio ou os itens esgotaram.");

  let address;
  try {
    address = await lookupCep(cep);
  } catch {
    return error(502, "Não conseguimos confirmar o CEP agora. Tenta de novo em instantes.");
  }
  if (!address) return error(400, "CEP não encontrado.");
  const options = await shippingOptions(getSettings().shipping, address, count, insurance);
  const delivery = options.find((o) => o.id === String(b.deliveryId ?? ""));
  if (!delivery) return error(409, "O frete mudou. Calcule de novo pelo CEP e escolha a entrega.");

  let fullAddress = "";
  if (delivery.needsAddress) {
    const street = clean(b.street, 120) || address.street;
    const number = clean(b.number, 12);
    if (!street || !number) return error(400, "Complete a rua e o número do endereço.");
    const complement = clean(b.complement, 60);
    const district = clean(b.district, 80) || address.district;
    fullAddress = `${street}, ${number}${complement ? `, ${complement}` : ""}${district ? ` · ${district}` : ""}`;
  }

  const shipping = delivery.priceCents;
  const order = createOrder({
    name,
    items,
    subtotalCents: subtotal,
    unpricedItems: unpriced,
    shippingName: delivery.name,
    shippingCents: shipping,
    totalCents: subtotal + (shipping ?? 0),
    cep,
    city: address.city,
    uf: address.uf,
    address: fullAddress,
    note: clean(b.note, 300),
  });
  return Response.json({ code: order.code, totalCents: order.totalCents });
}
