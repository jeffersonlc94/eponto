import React, { useState } from "react";
import {
  CalendarDays,
  Clock3,
  X,
  Trash2,
  Settings2,
  ShieldCheck,
} from "lucide-react";
const days = [
  "Domingo",
  "2ª feira",
  "3ª feira",
  "4ª feira",
  "5ª feira",
  "6ª feira",
  "Sábado",
];
const minutes = (s: string) =>
  s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : 0;
const hh = (n: number) =>
  `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const total = (times: string[]) => {
  let prev = 0,
    offset = 0;
  const list = times.filter(Boolean).map((t) => {
    let v = minutes(t) + offset;
    if (v < prev) {
      offset += 1440;
      v += 1440;
    }
    prev = v;
    return v;
  });
  return list.reduce((n, v, i) => (i % 2 ? n + v - list[i - 1] : n), 0);
};
export function ScheduleEditor({
  initial,
  onClose,
  onSave,
  busy,
  linked,
  error,
}: any) {
  const fresh = !initial?.id;
  const [draft, setDraft] = useState<any>(() => ({
    ...initial,
    name: initial?.name || "",
    kind: initial?.kind || "Semanal",
    cycleStart: initial?.cycleStart || new Date().toLocaleDateString("sv-SE"),
    cycle: initial?.cycle || [
      {
        day: 0,
        times: ["08:00", "20:00"],
        freeLunch: false,
        compensated: true,
        neutral: false,
      },
      {
        day: 1,
        times: [],
        freeLunch: false,
        compensated: false,
        neutral: false,
      },
    ],
    active: initial?.active !== false,
    toleranceMode: initial?.toleranceMode || (fresh ? "perPunch" : "category"),
    tolerancePerPunch: initial?.tolerancePerPunch ?? 5,
    toleranceDaily: initial?.toleranceDaily ?? 10,
    tolerance: initial?.tolerance ?? 0,
    week:
      initial?.week ||
      Array.from({ length: 7 }, (_, day) => ({
        day,
        times: initial?.id
          ? (initial.days || []).includes(day)
            ? [
                initial.start,
                initial.breakStart,
                initial.breakEnd,
                initial.end,
              ].filter(Boolean)
            : []
          : day === 0
            ? []
            : day === 6
              ? ["08:00", "12:00"]
              : ["08:00", "12:00", "14:00", "18:00"],
        freeLunch: initial?.freeLunch ?? (fresh && day !== 0),
        compensated: initial?.compensated ?? (fresh && day !== 0),
        neutral: !!initial?.neutral,
      })),
  }));
  const [tab, setTab] = useState("Horário"),
    [localError, setLocalError] = useState("");
  const [cycleModel, setCycleModel] = useState(
    initial?.cycle ? "personalizado" : "12x36",
  );
  const set = (key: string, value: any) =>
    setDraft((s: any) => ({ ...s, [key]: value }));
  const cyclic = draft.kind === "Cíclica";
  const rows = cyclic ? draft.cycle : draft.week;
  const rowLabel = (day: number) => (cyclic ? `Dia ${day + 1}` : days[day]);
  const change = (day: number, key: string, value: any) => {
    if (cyclic) setCycleModel("personalizado");
    setDraft((s: any) => ({
      ...s,
      [cyclic ? "cycle" : "week"]: s[cyclic ? "cycle" : "week"].map((r: any) =>
        r.day === day ? { ...r, [key]: value } : r,
      ),
    }));
  };
  const weeklyTotal = rows.reduce((n: number, r: any) => n + total(r.times), 0);
  const workingDays = rows.filter((r: any) => r.times.some(Boolean)).length;
  return (
    <div className="registration-inline schedule-inline">
      <form
        className="schedule-editor ep-schedule sheet-editor"
        onSubmit={(e) => {
          e.preventDefault();
          setLocalError("");
          if (
            rows.some((r: any) => {
              const last = r.times.findLastIndex((t: string) => !!t);
              return r.times.slice(0, last + 1).some((t: string) => !t);
            })
          ) {
            setLocalError(
              "Preencha os horários em sequência, sem deixar entradas ou saídas intermediárias vazias.",
            );
            setTab("Horário");
            return;
          }
          onSave({
            ...draft,
            id: linked ? undefined : draft.id,
            days: cyclic
              ? []
              : draft.week
                  .filter((r: any) => r.times.some(Boolean))
                  .map((r: any) => r.day),
            week: cyclic
              ? undefined
              : draft.week.map((r: any) => ({
                  ...r,
                  times: r.times.filter(Boolean),
                })),
            cycle: cyclic
              ? draft.cycle.map((r: any) => ({
                  ...r,
                  times: r.times.filter(Boolean),
                }))
              : undefined,
            cycleStart: cyclic ? draft.cycleStart : undefined,
          });
        }}
      >
        <div className="schedule-heading">
          <div>
            <span className="eyebrow">EPONTO / JORNADAS</span>
            <h2>{initial?.id ? "Editar jornada" : "Nova jornada"}</h2>
          </div>
          <button
            type="button"
            className="icon"
            onClick={onClose}
            aria-label="Fechar horário"
          >
            <X size={20} />
          </button>
        </div>
        <div
          className="sheet-tabs"
          role="tablist"
          aria-label="Configuração da jornada"
        >
          {[
            ["Horário", "Horários", CalendarDays],
            ["Parâmetros básicos", "Regras de apuração", Settings2],
            ["Tolerâncias", "Tolerâncias", ShieldCheck],
          ].map(([value, label, Icon]: any) => (
            <button
              type="button"
              role="tab"
              aria-selected={tab === value}
              key={value}
              className={tab === value ? "selected" : ""}
              onClick={() => setTab(value)}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
        <div className="schedule-layout">
          <div className="schedule-body">
            {(error || localError) && (
              <div className="error">{localError || error}</div>
            )}
            <div className="schedule-meta">
              <label>
                Nome da jornada
                <input
                  value={draft.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="Ex.: Equipe administrativa"
                  required
                />
              </label>
              <label>
                Repetição
                <select
                  value={draft.kind}
                  onChange={(e) => set("kind", e.target.value)}
                  aria-label="Repetição"
                >
                  <option>Semanal</option>
                  <option>Cíclica</option>
                </select>
              </label>
              <fieldset>
                <legend>Situação</legend>
                <label>
                  <input
                    type="radio"
                    checked={draft.active}
                    onChange={() => set("active", true)}
                  />{" "}
                  Ativa
                </label>
                <label>
                  <input
                    type="radio"
                    checked={!draft.active}
                    onChange={() => set("active", false)}
                  />{" "}
                  Inativa
                </label>
              </fieldset>
            </div>
            {cyclic && (
              <div className="cycle-settings">
                <label>
                  Modelo
                  <select
                    value={cycleModel}
                    onChange={(e) => {
                      setCycleModel(e.target.value);
                      if (e.target.value === "12x36")
                        set("cycle", [
                          {
                            day: 0,
                            times: ["08:00", "20:00"],
                            freeLunch: false,
                            compensated: true,
                            neutral: false,
                          },
                          {
                            day: 1,
                            times: [],
                            freeLunch: false,
                            compensated: false,
                            neutral: false,
                          },
                        ]);
                    }}
                  >
                    <option value="personalizado">Personalizado</option>
                    <option value="12x36">
                      12×36 (1 dia de trabalho / 1 de folga)
                    </option>
                  </select>
                </label>
                <label>
                  Dias no ciclo
                  <input
                    type="number"
                    min={2}
                    max={31}
                    value={draft.cycle.length}
                    onChange={(e) => {
                      const count = Number(e.target.value);
                      setCycleModel("personalizado");
                      if (Number.isInteger(count) && count >= 2 && count <= 31)
                        set(
                          "cycle",
                          Array.from(
                            { length: count },
                            (_, day) =>
                              draft.cycle[day] || {
                                day,
                                times: [],
                                freeLunch: false,
                                compensated: false,
                                neutral: false,
                              },
                          ),
                        );
                    }}
                  />
                </label>
                <label>
                  Início do ciclo (Dia 1)
                  <input
                    type="date"
                    required
                    value={draft.cycleStart}
                    onChange={(e) => set("cycleStart", e.target.value)}
                  />
                </label>
                <p>
                  O ciclo se repete a cada {draft.cycle.length} dias. No vínculo
                  do funcionário, ajuste a data do Dia 1 para alternar as
                  equipes. Na escala 12×36, use datas consecutivas para os dois
                  vigilantes.
                </p>
              </div>
            )}
            {tab === "Horário" && (
              <section className="schedule-sheet-section">
                <div className="sheet-summary">
                  <span>
                    <Clock3 size={16} />{" "}
                    {cyclic ? "Carga por ciclo" : "Carga semanal"}{" "}
                    <strong>{hh(weeklyTotal)}</strong>
                  </span>
                  <span>
                    {workingDays} {workingDays === 1 ? "dia" : "dias"} de
                    trabalho
                  </span>
                </div>
                <div className="schedule-sheet-scroll">
                  <table className="schedule-sheet">
                    <caption className="sr-only">
                      Horários e regras por dia da semana
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Dia</th>
                        {[0, 1, 2].map((pair) => (
                          <React.Fragment key={pair}>
                            <th scope="col">Entrada {pair + 1}</th>
                            <th scope="col">Saída {pair + 1}</th>
                          </React.Fragment>
                        ))}
                        <th scope="col">Total</th>
                        <th scope="col">
                          Almoço
                          <br />
                          livre
                        </th>
                        <th scope="col">
                          Compensação
                          <br />
                          diária
                        </th>
                        <th scope="col">
                          Dia
                          <br />
                          neutro
                        </th>
                        <th scope="col">
                          <span className="sr-only">Ações</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(cyclic
                        ? rows.map((r: any) => r.day)
                        : [1, 2, 3, 4, 5, 6, 0]
                      ).map((day: number) => {
                        const row = rows.find((r: any) => r.day === day);
                        const hasWork = row.times.some(Boolean);
                        return (
                          <tr
                            key={day}
                            className={hasWork ? "" : "sheet-day-off"}
                          >
                            <th scope="row">{rowLabel(day)}</th>
                            {Array.from({ length: 6 }, (_, index) => (
                              <td key={index}>
                                <input
                                  type="time"
                                  aria-label={`${rowLabel(day)} ${index % 2 ? "Saída" : "Entrada"} ${Math.floor(index / 2) + 1}`}
                                  value={row.times[index] || ""}
                                  disabled={busy}
                                  onChange={(e) => {
                                    const times = Array.from(
                                      { length: 6 },
                                      (_, j) => row.times[j] || "",
                                    );
                                    times[index] = e.target.value;
                                    change(day, "times", times);
                                  }}
                                />
                              </td>
                            ))}
                            <td className="sheet-total">
                              {hh(total(row.times))}
                            </td>
                            {[
                              ["freeLunch", "Almoço livre"],
                              ["compensated", "Compensação diária"],
                              ["neutral", "Dia neutro"],
                            ].map(([key, label]) => (
                              <td key={key}>
                                <input
                                  type="checkbox"
                                  aria-label={`${rowLabel(day)} ${label}`}
                                  checked={!!row[key]}
                                  disabled={busy}
                                  onChange={(e) =>
                                    change(day, key, e.target.checked)
                                  }
                                />
                              </td>
                            ))}
                            <td>
                              <button
                                type="button"
                                className="icon"
                                title={`Limpar horários de ${rowLabel(day)}`}
                                aria-label={`Limpar horários de ${rowLabel(day)}`}
                                disabled={busy || !hasWork}
                                onClick={() => change(day, "times", [])}
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row" colSpan={7}>
                          {cyclic ? "Total do ciclo" : "Total semanal"}
                        </th>
                        <td className="sheet-total">{hh(weeklyTotal)}</td>
                        <td colSpan={4} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="sheet-help">
                  Preencha as entradas e saídas em sequência. Deixe os horários
                  vazios nos dias de folga.
                </p>
                {cyclic &&
                  draft.cycleStart &&
                  Number.isFinite(
                    Date.parse(draft.cycleStart + "T12:00:00Z"),
                  ) && (
                    <div className="cycle-preview" aria-label="Prévia do ciclo">
                      {Array.from({ length: 8 }, (_, i) => {
                        const date = new Date(draft.cycleStart + "T12:00:00Z");
                        date.setUTCDate(date.getUTCDate() + i);
                        const row = draft.cycle[i % draft.cycle.length];
                        return (
                          <div
                            key={i}
                            className={
                              row.times.some(Boolean) ? "work" : "rest"
                            }
                          >
                            <span>
                              {date.toLocaleDateString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                                timeZone: "UTC",
                              })}
                            </span>
                            <strong>
                              {row.times.some(Boolean) ? "Trabalho" : "Folga"}
                            </strong>
                            <small>Dia {(i % draft.cycle.length) + 1}</small>
                          </div>
                        );
                      })}
                    </div>
                  )}
              </section>
            )}
            {tab === "Parâmetros básicos" && (
              <div className="parameter-info">
                <div className="week-section-title">
                  <h3>Regras que acompanham a jornada</h3>
                </div>
                <article>
                  <h4>Almoço livre</h4>
                  <p>
                    Permite deslocar o intervalo, mantendo a duração prevista.
                    Desmarcado, os horários do intervalo são comparados com a
                    jornada.
                  </p>
                </article>
                <article>
                  <h4>Compensação diária</h4>
                  <p>
                    Compara o total realizado com a carga diária e permite
                    compensar entradas e saídas dentro do próprio dia.
                    Desmarcada, atrasos e extras são separados.
                  </p>
                </article>
                <article>
                  <h4>Dia neutro</h4>
                  <p>
                    Sem marcações, o dia é tratado como folga. Com marcações,
                    aplica-se a jornada cadastrada.
                  </p>
                </article>
                <p>
                  Essas opções são definidas em cada dia da semana. Marcações
                  incompletas ou com alertas continuam pendentes de revisão.
                </p>
              </div>
            )}
            {tab === "Tolerâncias" && (
              <div className="form-grid tolerance-form">
                <label>
                  Forma de tolerância
                  <select
                    value={draft.toleranceMode}
                    onChange={(e) => set("toleranceMode", e.target.value)}
                  >
                    <option value="category">
                      Por total de cada categoria
                    </option>
                    <option value="perPunch">Por batida e limite diário</option>
                  </select>
                </label>
                {draft.toleranceMode === "perPunch" ? (
                  <>
                    <label>
                      Minutos por batida
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={draft.tolerancePerPunch}
                        onChange={(e) =>
                          set("tolerancePerPunch", +e.target.value)
                        }
                      />
                    </label>
                    <label>
                      Limite diário em minutos
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={draft.toleranceDaily}
                        onChange={(e) => set("toleranceDaily", +e.target.value)}
                      />
                    </label>
                  </>
                ) : (
                  <label>
                    Tolerância em minutos
                    <input
                      type="number"
                      min={0}
                      max={180}
                      value={draft.tolerance}
                      onChange={(e) => set("tolerance", +e.target.value)}
                    />
                  </label>
                )}
                <p className="form-help">
                  O total trabalhado preserva os minutos reais. As tolerâncias
                  são aplicadas na classificação de extras, faltas e atrasos.
                </p>
              </div>
            )}
            {linked && (
              <p className="version-note">
                Este horário já está vinculado. Ao salvar, será criada uma nova
                versão. Utilize o vínculo com data de vigência para aplicá-la,
                preservando os períodos anteriores.
              </p>
            )}
          </div>
        </div>
        <div className="schedule-footer">
          <div>
            <button type="button" className="secondary" onClick={onClose}>
              Cancelar
            </button>
            <button disabled={busy}>
              {busy ? "Salvando…" : linked ? "Salvar nova versão" : "Salvar"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
