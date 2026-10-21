import React, { useState } from "react";
import {
  CalendarDays,
  Clock3,
  ArrowDown,
  Copy,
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
    kind: "Semanal",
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
  const set = (key: string, value: any) =>
    setDraft((s: any) => ({ ...s, [key]: value }));
  const change = (day: number, key: string, value: any) =>
    setDraft((s: any) => ({
      ...s,
      week: s.week.map((r: any) =>
        r.day === day ? { ...r, [key]: value } : r,
      ),
    }));
  const weeklyTotal = draft.week.reduce(
    (n: number, r: any) => n + total(r.times),
    0,
  );
  const workingDays = draft.week.filter((r: any) =>
    r.times.some(Boolean),
  ).length;
  return (
    <div className="overlay">
      <form
        className="schedule-editor ep-schedule"
        onSubmit={(e) => {
          e.preventDefault();
          setLocalError("");
          if (
            draft.week.some((r: any) => {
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
            days: draft.week
              .filter((r: any) => r.times.some(Boolean))
              .map((r: any) => r.day),
            week: draft.week.map((r: any) => ({
              ...r,
              times: r.times.filter(Boolean),
            })),
          });
        }}
      >
        <div className="schedule-heading">
          <div>
            <span className="eyebrow">EPONTO / JORNADAS</span>
            <h2>
              {initial?.id ? "Editar jornada" : "Organize a semana de trabalho"}
            </h2>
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
        <div className="schedule-layout">
          <aside className="schedule-rail">
            <div className="weekly-summary">
              <Clock3 size={22} />
              <small>CARGA SEMANAL</small>
              <strong>
                {hh(weeklyTotal)}
                <span>h</span>
              </strong>
              <p>{workingDays} dias de trabalho</p>
            </div>
            <div className="schedule-tabs">
              {[
                ["Horário", "Semana de trabalho", CalendarDays],
                ["Parâmetros básicos", "Como apurar", Settings2],
                ["Tolerâncias", "Tolerâncias", ShieldCheck],
              ].map(([value, label, Icon]: any) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => setTab(value)}
                  className={tab === value ? "selected" : ""}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>
            <p className="rail-help">
              Uma semana bem definida deixa a conferência do ponto mais simples.
            </p>
          </aside>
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
                <select value="Semanal" onChange={() => {}}>
                  <option>Semanal</option>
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
            {tab === "Horário" && (
              <div className="weekly-days">
                <div className="week-section-title">
                  <h3>Horários de cada dia</h3>
                  <span>Até três períodos por dia</span>
                </div>
                {[1, 2, 3, 4, 5, 6, 0].map((day, i) => {
                  const row = draft.week.find((r: any) => r.day === day),
                    hasWork = row.times.some(Boolean);
                  return (
                    <section
                      className={"schedule-day " + (!hasWork ? "day-off" : "")}
                      key={day}
                    >
                      <div className="schedule-day-title">
                        <div className="day-letter">
                          {["D", "S", "T", "Q", "Q", "S", "S"][day]}
                        </div>
                        <div>
                          <h4>
                            {
                              [
                                "Domingo",
                                "Segunda-feira",
                                "Terça-feira",
                                "Quarta-feira",
                                "Quinta-feira",
                                "Sexta-feira",
                                "Sábado",
                              ][day]
                            }
                          </h4>
                          <span>
                            {hasWork ? "Expediente" : "Sem expediente"}
                          </span>
                        </div>
                        <b>{hh(total(row.times))}</b>
                        <div className="day-actions">
                          <button
                            type="button"
                            title="Copiar horários para o próximo dia"
                            disabled={i === 6}
                            onClick={() => {
                              const next = [1, 2, 3, 4, 5, 6, 0][i + 1];
                              setDraft((s: any) => ({
                                ...s,
                                week: s.week.map((r: any) =>
                                  r.day === next
                                    ? {
                                        ...row,
                                        day: next,
                                        times: [...row.times],
                                      }
                                    : r,
                                ),
                              }));
                            }}
                          >
                            <ArrowDown size={15} />
                          </button>
                          <button
                            type="button"
                            title="Limpar horários do dia"
                            onClick={() => change(day, "times", [])}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                      <div className="day-periods">
                        {[0, 1, 2].map((pair) => (
                          <div className="period-pair" key={pair}>
                            <span>{pair + 1}º período</span>
                            <div>
                              {[pair * 2, pair * 2 + 1].map((index, j) => (
                                <React.Fragment key={index}>
                                  {j === 1 && (
                                    <span className="period-to">até</span>
                                  )}
                                  <label>
                                    <span>{j ? "Saída" : "Entrada"}</span>
                                    <input
                                      type="time"
                                      aria-label={`${days[day]} ${j ? "Saída" : "Entrada"} ${pair + 1}`}
                                      value={row.times[index] || ""}
                                      onChange={(e) => {
                                        const times = Array.from(
                                          { length: 6 },
                                          (_, j) => row.times[j] || "",
                                        );
                                        times[index] = e.target.value;
                                        change(day, "times", times);
                                      }}
                                    />
                                  </label>
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="day-rules">
                        {[
                          ["freeLunch", "Almoço livre"],
                          ["compensated", "Compensação diária"],
                          ["neutral", "Dia neutro"],
                        ].map(([key, label]) => (
                          <label
                            key={key}
                            className={row[key] ? "enabled" : ""}
                          >
                            <input
                              type="checkbox"
                              checked={!!row[key]}
                              onChange={(e) =>
                                change(day, key, e.target.checked)
                              }
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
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
          <button
            type="button"
            className="secondary"
            onClick={() =>
              setDraft((s: any) => ({
                ...s,
                id: undefined,
                name: s.name + " (cópia)",
              }))
            }
          >
            <Copy size={15} /> Copiar horário
          </button>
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
