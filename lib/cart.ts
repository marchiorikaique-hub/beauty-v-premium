// Carrinho da loja. Guarda só produto + opção + quantidade no aparelho da cliente;
// nome, preço e foto vêm sempre do catálogo atual (servidor), então nunca fica preço velho.
import { formatBRL } from "./format";
import { whatsappLink } from "./site";
import type { Product, ShippingOption } from "./types";

/** Dados do fechamento: quem recebe, como e onde. */
export interface CheckoutInfo {
  /** código do pedido registrado no site, ex.: BV-K7Q2M */
  code?: string;
  name: string;
  delivery: ShippingOption;
  address?: {
    cep: string;
    street: string;
    number: string;
    complement: string;
    district: string;
    city: string;
    uf: string;
  };
  note?: string;
}

const fmtCep = (c: string) => (c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : c);

export interface CartLine {
  productId: number;
  /** nome da opção escolhida (ex.: "Pêssego"); vazio quando o produto não tem opções */
  variant: string;
  qty: number;
}

/** O que o carrinho precisa saber de cada produto à venda. */
export interface CartProduct {
  id: number;
  slug: string;
  name: string;
  brand: string;
  priceCents: number | null;
  inStock: boolean;
  image: string;
  cutout: boolean;
  variantLabel: string;
  variants: { name: string; color: string; image: string; inStock: boolean }[];
}

export interface CartRow extends CartLine {
  product: CartProduct;
  /** bolinha da opção, quando tem */
  color: string;
  image: string;
  available: boolean;
  lineCents: number | null;
}

export const MAX_QTY = 20;

export function toCartProduct(p: Product): CartProduct {
  const cover = p.images[0];
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    priceCents: p.priceCents,
    inStock: p.inStock,
    image: cover?.url ?? "",
    cutout: cover?.cutout ?? false,
    variantLabel: p.variantLabel,
    variants: p.variants.map((v) => ({ name: v.name, color: v.color, image: v.image, inStock: v.inStock })),
  };
}

export function lineKey(l: Pick<CartLine, "productId" | "variant">) {
  return `${l.productId}::${l.variant}`;
}

/** Junta o que está salvo com o catálogo atual; some o que saiu da loja ou mudou de opção. */
export function resolveCart(lines: CartLine[], catalog: Map<number, CartProduct>): CartRow[] {
  const rows: CartRow[] = [];
  for (const l of lines) {
    const product = catalog.get(l.productId);
    if (!product) continue;
    const opt = l.variant ? product.variants.find((v) => v.name === l.variant) : undefined;
    if (l.variant && !opt) continue;
    if (!l.variant && product.variants.length > 0) continue;
    const qty = Math.min(MAX_QTY, Math.max(1, Math.floor(l.qty) || 1));
    const available = product.inStock && (opt ? opt.inStock : true);
    rows.push({
      ...l,
      qty,
      product,
      color: opt?.color ?? "",
      image: opt?.image || product.image,
      available,
      lineCents: product.priceCents == null ? null : product.priceCents * qty,
    });
  }
  return rows;
}

export function cartTotals(rows: CartRow[]) {
  const live = rows.filter((r) => r.available);
  const cents = live.reduce((n, r) => n + (r.lineCents ?? 0), 0);
  const unpriced = live.filter((r) => r.lineCents == null).length;
  const count = live.reduce((n, r) => n + r.qty, 0);
  return { cents, unpriced, count };
}

/** Mensagem pronta pro WhatsApp da loja, com tudo que a cliente escolheu. */
export function cartMessage(rows: CartRow[], checkout?: CheckoutInfo): string {
  const live = rows.filter((r) => r.available);
  const { cents, unpriced } = cartTotals(rows);
  const ship = checkout?.delivery;
  const shipCents = ship?.priceCents ?? 0;
  const lines = live.map((r) => {
    const opt = r.variant ? ` (${r.product.variantLabel || "Opção"}: ${r.variant})` : "";
    const brand = r.product.brand ? ` · ${r.product.brand}` : "";
    const price = r.lineCents == null ? "valor a confirmar" : formatBRL(r.lineCents);
    return `• ${r.qty}x ${r.product.name}${opt}${brand}\n   ${price}`;
  });
  const pending = unpriced > 0 || (ship != null && ship.priceCents == null);
  const sum = cents + shipCents;
  const total = !pending
    ? `*Total: ${formatBRL(sum)}*`
    : sum > 0
      ? `*Total parcial: ${formatBRL(sum)}* (+ ${[unpriced > 0 ? (unpriced === 1 ? "1 item" : `${unpriced} itens`) : "", ship?.priceCents == null && ship ? "frete" : ""].filter(Boolean).join(" e ")} a confirmar)`
      : "*Valores a confirmar*";

  if (!checkout) {
    return ["Oi! Montei meu pedido no site da Beauty V Premium ✨", "", ...lines, "", total, "", "Como fica o pagamento e a entrega?"].join("\n");
  }

  const a = checkout.address;
  const shipLine =
    ship!.priceCents == null
      ? `${ship!.name} (valor a combinar)`
      : ship!.priceCents === 0
        ? `${ship!.name} (grátis)`
        : `${ship!.name}: ${formatBRL(ship!.priceCents)}${ship!.days ? `, ${ship!.days} ${ship!.days === 1 ? "dia útil" : "dias úteis"}` : ""}`;
  return [
    checkout.code
      ? `Oi! Fechei o pedido *${checkout.code}* no site da Beauty V Premium ✨`
      : "Oi! Fechei meu pedido no site da Beauty V Premium ✨",
    "",
    ...lines,
    "",
    `*Subtotal:* ${unpriced > 0 && cents === 0 ? "a confirmar" : formatBRL(cents)}`,
    `*Entrega:* ${shipLine}`,
    total,
    "",
    `*Nome:* ${checkout.name}`,
    ...(a
      ? [
          `*Endereço:* ${a.street}, ${a.number}${a.complement ? `, ${a.complement}` : ""}`,
          `${a.district ? `${a.district}, ` : ""}${a.city}/${a.uf} · CEP ${fmtCep(a.cep)}`,
        ]
      : []),
    ...(checkout.note ? ["", `*Observação:* ${checkout.note}`] : []),
    "",
    "Como fica o pagamento?",
  ].join("\n");
}

export function cartWhatsappLink(number: string, rows: CartRow[], checkout?: CheckoutInfo) {
  return whatsappLink(number, cartMessage(rows, checkout));
}
