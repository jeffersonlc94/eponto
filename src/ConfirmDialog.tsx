import React, { useEffect, useRef } from "react";
import { CircleHelp, TriangleAlert } from "lucide-react";
import "./employees.css";

/** Pergunta antes de uma ação; Esc ou clique fora cancelam. */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirmar",
  danger = false,
  onConfirm,
  onCancel,
}: any) {
  const confirm = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirm.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onCancel]);
  return (
    <div
      className="overlay cat-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        className={`confirm-dialog ${danger ? "danger" : ""}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
      >
        <span className="confirm-icon" aria-hidden="true">
          {danger ? <TriangleAlert size={22} /> : <CircleHelp size={22} />}
        </span>
        <div>
          <h2 id="confirm-title">{title}</h2>
          <p id="confirm-message">{message}</p>
        </div>
        <footer>
          <button type="button" className="secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button
            type="button"
            ref={confirm}
            className={danger ? "danger" : ""}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </footer>
      </div>
    </div>
  );
}
