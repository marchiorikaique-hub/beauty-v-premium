import { Checkout } from "@/components/cart/Checkout";

export const metadata = { title: "Finalizar pedido", robots: { index: false } };

export default function FinalizarPage() {
  return <Checkout />;
}
