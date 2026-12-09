import React, { useState } from "react";
import { FileText, Printer, Download, X } from "lucide-react";
import { printDocument } from "./download";
export function ReportViewer({
  html,
  onClose,
  onPdf,
  busy,
  all,
  title = "Visualizar cartão de ponto",
}: any) {
  const [zoom, setZoom] = useState("100");
  return (
    <div className="overlay report-overlay">
      <section
        className="report-viewer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="viewer-toolbar">
          <div className="viewer-title">
            <span className="viewer-symbol">
              <FileText size={22} />
            </span>
            <div>
              <span className="viewer-eyebrow">EPONTO / RELATÓRIOS</span>
              <h2>{title}</h2>
              <small>Confira o relatório antes de imprimir ou salvar.</small>
            </div>
          </div>
          <div className="actions">
            <label className="viewer-zoom">
              Zoom
              <select value={zoom} onChange={(e) => setZoom(e.target.value)}>
                {["80", "100", "125", "150", "200"].map((z) => (
                  <option key={z} value={z}>
                    {z}%
                  </option>
                ))}
              </select>
            </label>
            <button className="secondary" onClick={onPdf} disabled={busy}>
              <Download size={16} /> Salvar PDF
            </button>
            {
              <button onClick={() => printDocument(html)} disabled={busy}>
                <Printer size={16} /> Imprimir
              </button>
            }
            <button className="secondary" onClick={onClose}>
              <X size={16} /> Fechar
            </button>
          </div>
        </div>
        <iframe
          title={`Pré-visualização: ${title}`}
          sandbox=""
          srcDoc={html.replace(
            "</head>",
            `<style>body{zoom:${Number(zoom) / 100}}</style></head>`,
          )}
        />
      </section>
    </div>
  );
}
