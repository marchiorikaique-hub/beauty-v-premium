"use client";

import { useEffect, useRef, useState } from "react";
import { formatBRL } from "@/lib/format";
import { Copy, Sparkle, WhatsApp } from "../icons";

interface OrderSuccessProps {
  code: string | null;
  name: string;
  items: number;
  deliveryName: string;
  totalCents: number;
  pending: boolean;
  whatsappUrl: string;
  onDone: () => void;
}

/** Confirmação do pedido: check desenhando, código do pedido e o próximo passo (enviar no WhatsApp). */
export function OrderSuccess({ code, name, items, deliveryName, totalCents, pending, whatsappUrl, onDone }: OrderSuccessProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  const first = name.split(" ")[0];

  return (
    <dialog ref={ref} className="order-success" aria-labelledby="ok-title" onCancel={(e) => e.preventDefault()}>
      <div className="relative overflow-hidden rounded-[1.75rem] bg-cream px-6 pb-6 pt-9 text-center sm:px-9 sm:pb-8">
        <div aria-hidden className="satin absolute inset-x-0 top-0 h-28" />
        <Sparkle size={14} className="ok-spark absolute left-[22%] top-8 text-gold-soft" />
        <Sparkle size={10} className="ok-spark ok-spark-2 absolute right-[24%] top-12 text-rosa" />

        <svg viewBox="0 0 80 80" width={84} height={84} className="relative mx-auto" aria-hidden>
          <circle cx="40" cy="40" r="38" className="fill-cream" />
          <circle cx="40" cy="40" r="34" className="ok-ring fill-none stroke-vinho" strokeWidth="3" />
          <path d="M26 41.5 36 51l19-21" className="ok-check fill-none stroke-vinho" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>

        <h2 id="ok-title" className="title-caps mt-4 text-[1.7rem] text-ink">
          Pedido enviado!
        </h2>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-espresso/80">
          {first ? `${first}, seu` : "Seu"} pedido foi pro nosso WhatsApp. É só apertar <strong>enviar</strong> na conversa que a gente
          confirma {pending ? "os valores, " : ""}o pagamento e a entrega.
        </p>

        {code && (
          <div className="mx-auto mt-5 flex max-w-[16rem] items-center justify-between gap-3 rounded-2xl border border-dashed border-gold/60 bg-champagne-soft/50 px-4 py-3">
            <span className="text-left">
              <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-taupe-deep">Código do pedido</span>
              <span className="block font-mono text-xl font-semibold tracking-[0.08em] text-vinho">{code}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(code).then(() => setCopied(true));
              }}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-espresso hover:bg-cream hover:text-vinho"
              aria-label="Copiar código do pedido"
              title={copied ? "Copiado!" : "Copiar"}
            >
              {copied ? <span className="text-xs font-semibold text-success">Ok</span> : <Copy size={18} />}
            </button>
          </div>
        )}

        <dl className="mx-auto mt-5 max-w-xs space-y-1.5 text-left text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-espresso/75">Itens</dt>
            <dd className="font-medium text-ink">{items}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-espresso/75">Entrega</dt>
            <dd className="truncate font-medium text-ink">{deliveryName}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-espresso/10 pt-2">
            <dt className="font-semibold text-ink">{pending ? "Total parcial" : "Total"}</dt>
            <dd className="font-semibold text-ink">{formatBRL(totalCents)}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-2.5">
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-caps w-full py-3.5">
            <WhatsApp size={18} />
            Abrir o WhatsApp
          </a>
          <button type="button" onClick={onDone} className="btn btn-ghost w-full py-3">
            Voltar pra loja
          </button>
        </div>
        <p className="mt-3 text-xs text-taupe-deep">Guarde o código: ele identifica seu pedido na conversa.</p>
      </div>
    </dialog>
  );
}
