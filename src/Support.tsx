import React, { useState } from "react";
import { Coffee, Copy, Check } from "lucide-react";
import { qrSvg } from "../core/qrcode.mjs";

export const PIX_CODE =
  "00020126580014BR.GOV.BCB.PIX01367ddb9bca-7c41-4f94-9049-fcd7563b65ca5204000053039865802BR5921Jefferson Leite Costa6009SAO PAULO62140510LQa2JrsxPL6304DE32";
const qrImage =
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(qrSvg(PIX_CODE));

export function Support({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className={compact ? "support support-compact" : "panel support"}>
      <img src={qrImage} alt="QR Code Pix para apoiar o ePonto" />
      <div>
        <span className="eyebrow">APOIE O PROJETO</span>
        <h2>
          <Coffee size={20} /> Me paga um café?
        </h2>
        <p>
          O ePonto é gratuito e mantido por uma pessoa. Se ele ajuda na sua
          empresa, um Pix de qualquer valor ajuda a manter o desenvolvimento.
          Aponte a câmera do app do banco para o QR Code ou use o Pix Copia e
          Cola.
        </p>
        <button
          type="button"
          className="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(PIX_CODE);
              setCopied(true);
              setTimeout(() => setCopied(false), 3000);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? "Código copiado" : "Copiar código Pix"}
        </button>
        <small>
          Recebedor: Jefferson Leite Costa. A doação é voluntária e não muda
          nada no uso do sistema.
        </small>
      </div>
    </section>
  );
}
