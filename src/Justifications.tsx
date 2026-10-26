import React, { useState } from "react";
import { ArrowLeft, Plus, Save, X } from "lucide-react";
const modeNames: any = {
  days: "Dias inteiros",
  interval: "Período de horas",
  hours: "Quantidade de horas",
};
const dateLabel = (s: string) => s?.split("-").reverse().join("/");
const duration = (n: number) =>
  `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

export function Justifications({
  state,
  reasonsOnly,
  canManage,
  admin,
  busy,
  from,
  to,
  setFrom,
  setTo,
  initial,
  onAction,
  onSaved,
  embedded = false,
}: any) {
  const [draft, setDraft] = useState<any>(
    !reasonsOnly && initial ? { kind: "leave", ...initial } : null,
  );
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [search, setSearch] = useState("");
  const reason = state.reasons.find((r: any) => r.id === draft?.reasonId);
  const finish = () => {
    setDraft(null);
    onSaved();
  };
  const leaves = state.leaves
    .filter(
      (l: any) =>
        (!employeeFilter || l.employeeId === employeeFilter) &&
        l.from <= to &&
        l.to >= from,
    )
    .sort((a: any, b: any) => b.at.localeCompare(a.at));
  if (draft)
    return (
      <div className="registration-inline">
        {!embedded && (
          <button
            type="button"
            className="link registration-back"
            disabled={busy}
            onClick={finish}
          >
            <ArrowLeft size={16} /> Voltar para{" "}
            {reasonsOnly ? "motivos" : "lançamentos"}
          </button>
        )}
        <form
          className="registration-form"
          onSubmit={(e) => {
            e.preventDefault();
            const data: any = Object.fromEntries(new FormData(e.currentTarget));
            if (draft.kind === "reason") {
              onAction(
                "save",
                {
                  type: "reason",
                  data: {
                    ...data,
                    id: draft.id,
                    paid: data.paid === "true",
                    active: data.active === "true",
                  },
                },
                finish,
              );
            } else if (draft.kind === "cancel") {
              onAction(
                "cancelJustification",
                { id: draft.id, reason: data.reason },
                finish,
              );
            } else {
              if (!reason) return;
              if (reason.mode !== "days") data.to = data.from;
              if (reason.mode === "hours") {
                const [h, m] = data.duration.split(":").map(Number);
                data.minutes = h * 60 + m;
              }
              onAction("justify", data, finish);
            }
          }}
        >
          {!embedded && (
            <div className="panel-title">
              <div>
                <h2>
                  {draft.kind === "reason"
                    ? draft.id
                      ? "Editar motivo"
                      : "Novo motivo"
                    : draft.kind === "cancel"
                      ? "Cancelar lançamento"
                      : "Lançar afastamento ou abono"}
                </h2>
                <p>
                  {draft.kind === "reason"
                    ? "Defina como este motivo será aplicado à apuração."
                    : "As marcações originais e as horas trabalhadas são preservadas."}
                </p>
              </div>
              <button
                type="button"
                className="icon"
                disabled={busy}
                onClick={finish}
                aria-label="Fechar formulário"
              >
                <X size={18} />
              </button>
            </div>
          )}
          <div className="form-grid">
            {draft.kind === "reason" ? (
              <>
                <label>
                  Nome do motivo
                  <input
                    name="name"
                    required
                    maxLength={120}
                    defaultValue={draft.name}
                  />
                </label>
                <label>
                  Abreviação
                  <input name="code" maxLength={12} defaultValue={draft.code} />
                </label>
                <label>
                  Modalidade
                  <select name="mode" defaultValue={draft.mode || "days"}>
                    {Object.entries(modeNames).map(([value, label]: any) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Efeito na apuração
                  <select name="paid" defaultValue={String(draft.paid ?? true)}>
                    <option value="true">Abonar a ausência</option>
                    <option value="false">Somente justificar, sem abono</option>
                  </select>
                </label>
                <label>
                  Situação
                  <select
                    name="active"
                    defaultValue={String(draft.active ?? true)}
                  >
                    <option value="true">Ativo</option>
                    <option value="false">Inativo</option>
                  </select>
                </label>
                <p className="form-help">
                  Mudanças no motivo valem para novos lançamentos. Os
                  lançamentos anteriores mantêm as regras registradas na
                  ocasião.
                </p>
              </>
            ) : draft.kind === "cancel" ? (
              <>
                <p className="form-help">
                  {draft.reasonName} · {dateLabel(draft.from)} a{" "}
                  {dateLabel(draft.to)}. O lançamento ficará no histórico como
                  cancelado e seu efeito será retirado da apuração.
                </p>
                <label className="full-field">
                  Motivo do cancelamento
                  <textarea name="reason" required rows={3} />
                </label>
              </>
            ) : (
              <>
                <label>
                  Funcionário
                  <select
                    name="employeeId"
                    disabled={embedded}
                    required
                    defaultValue={draft.employeeId || ""}
                  >
                    <option value="">Selecionar</option>
                    {state.employees.map((employee: any) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Motivo
                  {embedded && (
                    <input
                      type="hidden"
                      name="employeeId"
                      value={draft.employeeId}
                    />
                  )}
                  <select
                    name="reasonId"
                    required
                    value={draft.reasonId || ""}
                    onChange={(e) =>
                      setDraft({ ...draft, reasonId: e.target.value })
                    }
                  >
                    <option value="">Selecionar</option>
                    {state.reasons
                      .filter((r: any) => r.active)
                      .map((r: any) => (
                        <option key={r.id} value={r.id}>
                          {r.name} — {modeNames[r.mode]}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  {reason?.mode === "days" ? "Data inicial" : "Data"}
                  <input
                    type="date"
                    name="from"
                    required
                    defaultValue={draft.from || from}
                  />
                </label>
                {reason?.mode === "days" && (
                  <label>
                    Data final (inclusive)
                    <input
                      type="date"
                      name="to"
                      required
                      defaultValue={draft.to || draft.from || from}
                    />
                  </label>
                )}
                {reason?.mode === "interval" && (
                  <>
                    <label>
                      Início da ausência
                      <input name="startTime" type="time" required />
                    </label>
                    <label>
                      Fim da ausência
                      <input name="endTime" type="time" required />
                    </label>
                  </>
                )}
                {reason?.mode === "hours" && (
                  <label>
                    Quantidade de horas (HH:MM)
                    <input
                      name="duration"
                      placeholder="04:00"
                      defaultValue="04:00"
                      required
                      pattern="([01]?[0-9]|2[0-4]):[0-5][0-9]"
                      title="Informe horas e minutos, por exemplo 04:00"
                    />
                  </label>
                )}
                {reason && (
                  <p className="form-help">
                    {reason.paid
                      ? "O abono será limitado à ausência prevista na jornada. Não gera horas extras nem altera as batidas."
                      : "Este motivo registra a justificativa e mantém o desconto da ausência."}{" "}
                    {reason.mode !== "days" &&
                      "Este lançamento vale para um único dia."}
                  </p>
                )}
                <label className="full-field">
                  Descrição / justificativa
                  <textarea
                    name="notes"
                    required
                    rows={3}
                    placeholder="Ex.: Atestado apresentado, férias programadas ou reunião na escola do filho."
                  />
                </label>
              </>
            )}
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={finish}
            >
              Voltar
            </button>
            <button disabled={busy || (draft.kind === "leave" && !reason)}>
              <Save size={16} />
              {busy
                ? "Salvando…"
                : draft.kind === "cancel"
                  ? "Confirmar cancelamento"
                  : draft.kind === "reason"
                    ? "Salvar motivo"
                    : "Salvar lançamento"}
            </button>
          </div>
        </form>
      </div>
    );
  if (reasonsOnly)
    return (
      <section className="panel">
        <div className="toolbar">
          <div>
            <h3>Motivos de ajuste</h3>
            <p className="muted">
              Cadastre férias, atestados, licenças, folgas e outros motivos.
            </p>
          </div>
          {admin && (
            <button onClick={() => setDraft({ kind: "reason" })}>
              <Plus size={16} /> Novo motivo
            </button>
          )}
        </div>
        <div className="search">
          <input
            aria-label="Buscar motivo"
            placeholder="Buscar motivo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Motivo</th>
                <th>Abreviação</th>
                <th>Modalidade</th>
                <th>Efeito</th>
                <th>Situação</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {state.reasons
                .filter((r: any) =>
                  r.name.toLowerCase().includes(search.toLowerCase()),
                )
                .map((r: any) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.code || "—"}</td>
                    <td>{modeNames[r.mode]}</td>
                    <td>
                      {r.paid ? "Abona ausência" : "Somente justificativa"}
                    </td>
                    <td>{r.active ? "Ativo" : "Inativo"}</td>
                    <td>
                      {admin && (
                        <button
                          className="link"
                          onClick={() => setDraft({ kind: "reason", ...r })}
                        >
                          Editar motivo
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  return (
    <section className="panel">
      <div className="toolbar">
        <div>
          <h3>Afastamentos e abonos</h3>
          <p className="muted">
            Lançamentos de {dateLabel(from)} a {dateLabel(to)}, com histórico e
            responsável.
          </p>
        </div>
        {canManage && (
          <button onClick={() => setDraft({ kind: "leave" })}>
            <Plus size={16} /> Novo lançamento
          </button>
        )}
      </div>
      <div className="filters">
        <label>
          Funcionário
          <select
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
          >
            <option value="">Todos</option>
            {state.employees.map((e: any) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Data inicial
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Data final
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Funcionário</th>
              <th>Motivo</th>
              <th>Período</th>
              <th>Efeito</th>
              <th>Descrição</th>
              <th>Responsável</th>
              <th>Situação</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {leaves.map((l: any) => (
              <tr key={l.id}>
                <td>
                  {
                    state.employees.find((e: any) => e.id === l.employeeId)
                      ?.name
                  }
                </td>
                <td>{l.reasonName}</td>
                <td>
                  {dateLabel(l.from)}
                  {l.from !== l.to ? ` a ${dateLabel(l.to)}` : ""}
                  {l.mode === "hours"
                    ? ` · ${duration(l.minutes)}`
                    : l.mode === "interval"
                      ? ` · ${l.startTime}–${l.endTime}`
                      : ""}
                </td>
                <td>{l.paid ? "Abono" : "Justificativa"}</td>
                <td className="justification-description">
                  {l.notes}
                  {l.canceled && (
                    <p>
                      Cancelado por {l.canceledBy}: {l.cancelReason}
                    </p>
                  )}
                </td>
                <td>
                  {l.actor}
                  <small className="record-date">
                    {new Date(l.at).toLocaleString("pt-BR")}
                  </small>
                </td>
                <td>
                  <span className={l.canceled ? "badge warning" : "badge"}>
                    {l.canceled ? "Cancelado" : "Lançado"}
                  </span>
                </td>
                <td>
                  {canManage && !l.canceled && (
                    <button
                      className="link"
                      onClick={() => setDraft({ kind: "cancel", ...l })}
                    >
                      Cancelar lançamento
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!leaves.length && (
          <div className="empty">Nenhum lançamento neste período.</div>
        )}
      </div>
    </section>
  );
}
