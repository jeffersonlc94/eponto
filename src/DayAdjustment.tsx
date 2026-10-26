import React, { useEffect, useRef, useState } from "react";
import { X, Clock3, History, FileCheck2, Fingerprint } from "lucide-react";
import { Justifications } from "./Justifications";
const fmt = (n: any) =>
  n == null
    ? "Pendente"
    : `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
export function DayAdjustment({
  row,
  employee,
  state,
  busy,
  error,
  onClose,
  onReview,
  onAction,
}: any) {
  const [tab, setTab] = useState("new");
  const [draft, setDraft] = useState<any>({
    employeeId: employee.id,
    from: row.date,
    to: row.date,
  });
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current
      ?.querySelector<HTMLElement>("button")
      ?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onClose();
      }
      if (event.key === "Tab") {
        const elements = Array.from(
          panel.current?.querySelectorAll<HTMLElement>(
            "button:not(:disabled),input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled)",
          ) || [],
        ).filter((el) => el.offsetParent !== null);
        const first = elements[0],
          last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [busy, onClose]);
  const records = state.leaves
    .filter(
      (l: any) =>
        l.employeeId === employee.id && l.from <= row.date && l.to >= row.date,
    )
    .sort((a: any, b: any) => b.at.localeCompare(a.at));
  return (
    <div className="overlay day-adjustment-overlay">
      <div
        ref={panel}
        className="day-adjustment"
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-adjustment-title"
      >
        <div className="day-adjustment-heading">
          <div>
            <span className="eyebrow">
              TRATAMENTO DO DIA · {row.date.split("-").reverse().join("/")}
            </span>
            <h2 id="day-adjustment-title">{employee.name}</h2>
            <p>Registre a ausência e continue na mesma apuração.</p>
          </div>
          <button
            className="icon"
            disabled={busy}
            onClick={onClose}
            aria-label="Fechar ajustes do dia"
          >
            <X size={20} />
          </button>
        </div>
        <div className="day-adjustment-summary">
          {[
            ["Previsto", row.planned],
            ["Trabalhado", row.worked],
            ["Ausência", row.missing],
            ["Abonado", row.abono],
          ].map(([label, value]: any) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{fmt(value)}</strong>
            </div>
          ))}
        </div>
        <div
          className="day-adjustment-tabs"
          role="tablist"
          aria-label="Ações do dia"
        >
          <button
            role="tab"
            aria-selected={tab === "new"}
            disabled={busy}
            onClick={() => setTab("new")}
          >
            <FileCheck2 size={16} /> Registrar ausência
          </button>
          <button
            role="tab"
            aria-selected={tab === "history"}
            disabled={busy}
            onClick={() => setTab("history")}
          >
            <History size={16} /> Lançamentos ({records.length})
          </button>
          <button disabled={busy || row.future} onClick={onReview}>
            <Fingerprint size={16} /> Revisar batidas
          </button>
        </div>
        <div className="day-adjustment-body">
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {tab === "history" ? (
            <div className="day-records">
              {!records.length && (
                <p className="muted">
                  Nenhum afastamento ou abono lançado neste dia.
                </p>
              )}
              {records.map((record: any) => (
                <article key={record.id}>
                  <div>
                    <b>{record.reasonName}</b>
                    <span
                      className={record.canceled ? "badge warning" : "badge"}
                    >
                      {record.canceled ? "Cancelado" : "Lançado"}
                    </span>
                  </div>
                  <p>{record.notes}</p>
                  <small>
                    {record.actor} ·{" "}
                    {new Date(record.at).toLocaleString("pt-BR")}
                  </small>
                  {record.canceled ? (
                    <p className="muted">Cancelamento: {record.cancelReason}</p>
                  ) : (
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() => {
                        setDraft({ ...record, kind: "cancel" });
                        setTab("new");
                      }}
                    >
                      Cancelar lançamento
                    </button>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <>
              {draft.kind !== "cancel" && (
                <div className="day-reason-shortcuts">
                  <span>Motivos frequentes</span>
                  {[
                    "reason-medical",
                    "reason-vacation",
                    "reason-rest",
                    "reason-hours",
                  ]
                    .map((id) =>
                      state.reasons.find((r: any) => r.id === id && r.active),
                    )
                    .filter(Boolean)
                    .map((reason: any) => (
                      <button
                        key={reason.id}
                        className={
                          draft.reasonId === reason.id
                            ? "selected"
                            : "secondary"
                        }
                        disabled={busy}
                        onClick={() =>
                          setDraft({
                            employeeId: employee.id,
                            from: row.date,
                            to: row.date,
                            reasonId: reason.id,
                          })
                        }
                      >
                        {reason.name}
                      </button>
                    ))}
                </div>
              )}
              <Justifications
                key={`${draft.id || "new"}-${draft.reasonId || ""}`}
                state={state}
                canManage
                admin
                busy={busy}
                from={row.date}
                to={row.date}
                initial={draft}
                embedded
                onSaved={onClose}
                onAction={onAction}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
