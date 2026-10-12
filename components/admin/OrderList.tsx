"use client";

import { useState, useTransition } from "react";
import { setOrderStatusAction } from "@/app/admin/actions";
import { formatBRL } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Box } from "../icons";
import { useToast } from "./Toast";

const STATUS: { id: Order["status"]; label: string; tone: string }[] = [
  { id: "novo", label: "Novo", tone: "bg-warning-soft text-warning" },
  { id: "pago", label: "Pago", tone: "bg-success-soft text-success" },
  { id: "enviado", label: "Enviado", tone: "bg-panel text-espresso" },
  { id: "cancelado", label: "Cancelado", tone: "bg-danger-soft text-danger" },
];

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Pedidos fechados no site, com o código que a cliente manda no WhatsApp. */
export function OrderList({ orders }: { orders: Order[] }) {
  const toast = useToast();
  const [status, setStatus] = useState<Record<number, Order["status"]>>({});
  const [open, setOpen] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [, start] = useTransition();

  const q = query.trim().toUpperCase();
  const shown = orders.filter((o) => !q || o.code.includes(q) || o.name.toUpperCase().includes(q));

  function change(o: Order, s: Order["status"]) {
    setStatus((m) => ({ ...m, [o.id]: s }));
    start(async () => {
      const res = await setOrderStatusAction(o.id, s);
      if (!res.ok) toast(res.error, "error");
    });
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[1.75rem]">Pedidos</h1>
          <p className="mt-1 text-sm text-taupe-deep">
            Cada pedido fechado no site ganha um código (ex.: BV-K7Q2M) que vem junto na mensagem do WhatsApp.
          </p>
        </div>
        <input
          className="adm-input !w-56"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar código ou nome"
          aria-label="Buscar pedido por código ou nome"
        />
      </div>

      {orders.length === 0 ? (
        <div className="adm-card flex flex-col items-center gap-3 px-6 py-14 text-center">
          <Box size={34} className="text-gold" />
          <h2 className="text-lg">Nenhum pedido ainda</h2>
          <p className="max-w-sm text-sm text-espresso/75">Quando uma cliente finalizar a compra no site, o pedido aparece aqui.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {shown.map((o) => {
            const st = status[o.id] ?? o.status;
            const tone = STATUS.find((s) => s.id === st)?.tone ?? "";
            const isOpen = open === o.id;
            const pending = o.unpricedItems > 0 || o.shippingCents == null;
            return (
              <li key={o.id} className="adm-card p-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button type="button" onClick={() => setOpen(isOpen ? null : o.id)} className="min-w-0 flex-1 text-left" aria-expanded={isOpen}>
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <span className="font-mono text-base font-semibold text-vinho">{o.code}</span>
                      <span className="truncate font-medium text-ink">{o.name}</span>
                    </span>
                    <span className="mt-0.5 block text-sm text-taupe-deep">
                      {when(o.createdAt)} · {o.items.reduce((n, i) => n + i.qty, 0)} itens · {o.shippingName}
                      {o.city ? ` · ${o.city}/${o.uf}` : ""}
                    </span>
                  </button>
                  <span className="text-right">
                    <span className="block font-semibold text-ink">{formatBRL(o.totalCents)}</span>
                    {pending && <span className="block text-xs text-taupe-deep">+ a combinar</span>}
                  </span>
                  <select
                    value={st}
                    onChange={(e) => change(o, e.target.value as Order["status"])}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium ${tone}`}
                    aria-label={`Situação do pedido ${o.code}`}
                  >
                    {STATUS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                {isOpen && (
                  <div className="mt-3 grid gap-3 border-t border-espresso/8 pt-3 text-sm sm:grid-cols-2">
                    <ul className="flex flex-col gap-1">
                      {o.items.map((i, k) => (
                        <li key={k} className="flex justify-between gap-3">
                          <span>
                            {i.qty}x {i.name}
                            {i.variant ? ` (${i.variant})` : ""}
                          </span>
                          <span className="shrink-0 text-espresso/80">{i.unitCents == null ? "a combinar" : formatBRL(i.unitCents * i.qty)}</span>
                        </li>
                      ))}
                      <li className="mt-1 flex justify-between gap-3 border-t border-espresso/8 pt-1">
                        <span>{o.shippingName}</span>
                        <span className="shrink-0 text-espresso/80">
                          {o.shippingCents == null ? "a combinar" : o.shippingCents === 0 ? "grátis" : formatBRL(o.shippingCents)}
                        </span>
                      </li>
                    </ul>
                    <div className="text-espresso/85">
                      {o.address ? (
                        <p>
                          {o.address}
                          <br />
                          {o.city}/{o.uf} · CEP {o.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2")}
                        </p>
                      ) : (
                        <p>Retirada (sem endereço)</p>
                      )}
                      {o.note && <p className="mt-2 italic">“{o.note}”</p>}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
