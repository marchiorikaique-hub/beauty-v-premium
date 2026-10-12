import { OrderList } from "@/components/admin/OrderList";
import { requireUser } from "@/lib/auth";
import { listOrders } from "@/lib/repo";

export const metadata = { title: "Pedidos" };

export default async function OrdersPage() {
  await requireUser();
  return <OrderList orders={listOrders()} />;
}
