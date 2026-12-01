import React, { useEffect, useRef, useState } from "react";
import {
  X,
  History,
  FileCheck2,
  Fingerprint,
  Plus,
  Save,
  Eraser,
} from "lucide-react";
import { Justifications } from "./Justifications";
const fmt = (n: any) =>
  n == null
    ? "Pendente"
    : `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
function PunchReview({ row, employee, busy, focusIndex, onAction, onClose }: any) {
  const pairs = (n: number) => Math.max(3, Math.ceil(n / 2));
  const [count, setCount] = useState(
    pairs(Math.max(row.times.length, row.expectedTimes?.length || 0)),
  );
  const [times, setTimes] = useState<string[]>(row.times);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const set = (i: number, value: string) => {
    const next = [...times];
    next[i] = value;
    setTimes(next);
  };
  const original = row.times.filter((_: string, i: number) => !row.adjusted?.[i]);
  return (
    <form
      className="punch-review"
      onSubmit={(e) => {
        e.preventDefault();
        const values = Array.from({ length: count * 2 }, (_, i) =>
          (times[i] || "").trim(),
        );
        const last = values.reduce((n, v, i) => (v ? i : n), -1);
        if (values.slice(0, last + 1).some((v) => !v)) {
          setProblem(
            "Preencha as marcações em sequência, sem deixar horários intermediários vazios.",
          );
          return;
        }
        if (!reason.trim()) {
          setProblem("Informe a justificativa da revisão.");
          return;
        }
        setProblem("");
        onAction(
          "adjust",
          {
            employeeId: employee.id,
            date: row.date,
            times: values.filter(Boolean),
            reason: reason.trim(),
          },
          onClose,
        );
      }}
    >
      <div className="punch-review-origin">
        <span>Marcações do relógio</span>
        <strong>{original.length ? original.join(" · ") : "Nenhuma"}</strong>
        {row.expectedTimes?.length > 0 && (
          <>
            <span>Jornada prevista</span>
            <strong>{row.expectedTimes.join(" · ")}</strong>
          </>
        )}
      </div>
      <div className="punch-review-pairs">
        {Array.from({ length: count }, (_, p) => (
          <fieldset key={p}>
            <legend>
              {p + 1}º período
              {row.expectedTimes?.[p * 2] && (
                <small>
                  previsto {row.expectedTimes[p * 2]} –{" "}
                  {row.expectedTimes[p * 2 + 1] || ""}
                </small>
              )}
            </legend>
            {[0, 1].map((o) => {
              const i = p * 2 + o;
              return (
                <label key={i}>
                  {o ? "Saída" : "Entrada"}
                  <input
                    name={"time" + i}
                    type="time"
                    value={times[i] || ""}
                    autoFocus={
                      focusIndex === i || (focusIndex == null && i === 0)
                    }
                    onChange={(e) => set(i, e.target.value)}
                  />
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <div className="punch-review-tools">
        <button
          type="button"
          className="link"
          onClick={() => setCount(count + 1)}
        >
          <Plus size={14} /> Adicionar período
        </button>
        <button
          type="button"
          className="link"
          onClick={() => setTimes([])}
          disabled={!times.some(Boolean)}
        >
          <Eraser size={14} /> Limpar horários
        </button>
      </div>
      <label className="punch-review-reason">
        Justificativa da revisão / correção
        <textarea
          name="reason"
          rows={2}
          value={reason}
          placeholder="Ex.: Esqueceu de registrar a saída; horário confirmado pelo gestor."
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <p className="form-help">
        Confirme a sequência de entradas e saídas em pares. Para jornada
        noturna, inclua os horários do dia seguinte após os do dia inicial. As
        marcações originais permanecem inalteradas.
      </p>
      {problem && (
        <div className="error" role="alert">
          {problem}
        </div>
      )}
      <div className="modal-footer">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={onClose}
        >
          Voltar
        </button>
        <button disabled={busy}>
          <Save size={16} /> {busy ? "Salvando…" : "Salvar revisão"}
        </button>
      </div>
    </form>
  );
}
export function DayAdjustment({
  row,
  employee,
  state,
  busy,
  error,
  onClose,
  initialTab = "new",
  focusIndex,
  onAction,
}: any) {
  const [tab, setTab] = useState(row.future ? "new" : initialTab);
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
    if (!panel.current?.contains(document.activeElement))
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
            <p>
              Revise as batidas ou registre ausência, folga ou abono sem sair
              da apuração.
            </p>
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
          <button
            role="tab"
            aria-selected={tab === "review"}
            disabled={busy || row.future}
            onClick={() => setTab("review")}
          >
            <Fingerprint size={16} /> Revisar batidas
          </button>
        </div>
        <div className="day-adjustment-body">
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {tab === "review" ? (
            <PunchReview
              row={row}
              employee={employee}
              busy={busy}
              focusIndex={focusIndex}
              onAction={onAction}
              onClose={onClose}
            />
          ) : tab === "history" ? (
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
