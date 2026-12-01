import React, { useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  CopyPlus,
  Users,
  CalendarDays,
  Repeat,
} from "lucide-react";
import { dayTotal, hh } from "./ScheduleEditor";
import { ConfirmDialog } from "./ConfirmDialog";

const dayShort = ["D", "S", "T", "Q", "Q", "S", "S"];
const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const today = () => new Date().toLocaleDateString("sv-SE");

/** Linhas do horário em formato único, inclusive para versões antigas. */
const scheduleRows = (s: any) =>
  s.kind === "Cíclica"
    ? s.cycle || []
    : s.week ||
      Array.from({ length: 7 }, (_, day) => ({
        day,
        times: (s.days || []).includes(day)
          ? [s.start, s.breakStart, s.breakEnd, s.end].filter(Boolean)
          : [],
      }));
const typical = (rows: any[]) => {
  const count: any = {};
  rows
    .filter((r) => r.times?.length)
    .forEach((r) => {
      const k = r.times.join(" ");
      count[k] = (count[k] || 0) + 1;
    });
  const best = Object.entries(count).sort(
    (a: any, b: any) => b[1] - a[1],
  )[0]?.[0] as string | undefined;
  if (!best) return "Sem horários";
  const t = best.split(" ");
  return Array.from({ length: Math.ceil(t.length / 2) }, (_, i) =>
    [t[i * 2], t[i * 2 + 1]].filter(Boolean).join("–"),
  ).join(" · ");
};

export function SchedulesPage({
  schedules,
  assignments,
  employees,
  onNew,
  onEdit,
  onDuplicate,
}: any) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("active");
  const [duplicate, setDuplicate] = useState<any>(null);
  const now = today();
  const current: any = {};
  employees.forEach((e: any) => {
    const a = assignments
      .filter((x: any) => x.employeeId === e.id && x.effective <= now)
      .sort((x: any, y: any) => y.effective.localeCompare(x.effective))[0];
    current[e.id] = a?.scheduleId || e.scheduleId;
  });
  const usage = (id: string) =>
    employees.filter((e: any) => current[e.id] === id).length;
  const list = schedules
    .filter(
      (s: any) =>
        (status === "all" ||
          (status === "active" ? s.active !== false : s.active === false)) &&
        s.name.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR")),
    )
    .sort((a: any, b: any) => a.name.localeCompare(b.name, "pt-BR"));
  const counts = {
    active: schedules.filter((s: any) => s.active !== false).length,
    inactive: schedules.filter((s: any) => s.active === false).length,
    all: schedules.length,
  };
  return (
    <>
      <section className="panel sch-list">
        <div className="sch-list-head">
          <div>
            <h3>Jornadas cadastradas</h3>
            <p>Horários semanais e escalas usados na apuração.</p>
          </div>
          <button onClick={onNew}>
            <Plus size={17} /> Nova jornada
          </button>
        </div>
        <div className="sch-list-tools">
          <label className="sch-search">
            <Search size={15} />
            <input
              placeholder="Buscar jornada"
              aria-label="Buscar jornada"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="sch-tabs" role="group" aria-label="Situação">
            {[
              ["active", "Ativas"],
              ["inactive", "Inativas"],
              ["all", "Todas"],
            ].map(([value, text]) => (
              <button
                key={value}
                type="button"
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
              >
                {text} <span>{(counts as any)[value]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table className="sch-table">
            <thead>
              <tr>
                <th>Jornada</th>
                <th>Dias</th>
                <th>Horário mais comum</th>
                <th className="num">Carga</th>
                <th className="num">Funcionários</th>
                <th>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((s: any) => {
                const rows = scheduleRows(s);
                const cyclic = s.kind === "Cíclica";
                const total = rows.reduce(
                  (n: number, r: any) => n + dayTotal(r.times || []),
                  0,
                );
                const people = usage(s.id);
                return (
                  <tr key={s.id} className={s.active === false ? "is-inactive" : ""}>
                    <td>
                      <strong className="sch-row-name">{s.name}</strong>
                      <span className="sch-row-meta">
                        <span className={`sch-kind ${cyclic ? "cyclic" : ""}`}>
                          {cyclic ? <Repeat size={12} /> : <CalendarDays size={12} />}
                          {cyclic ? `Escala de ${rows.length} dias` : "Semanal"}
                        </span>
                        {s.active === false && (
                          <span className="sch-badge-off">Inativa</span>
                        )}
                      </span>
                    </td>
                    <td>
                      <span className="sch-pills">
                        {cyclic
                          ? rows.slice(0, 8).map((r: any, i: number) => (
                              <i
                                key={i}
                                className={r.times?.length ? "work" : ""}
                                title={`Dia ${i + 1}: ${r.times?.length ? r.times.join(" – ") : "folga"}`}
                              >
                                {i + 1}
                              </i>
                            ))
                          : [1, 2, 3, 4, 5, 6, 0].map((d) => {
                              const r = rows.find((x: any) => x.day === d);
                              return (
                                <i
                                  key={d}
                                  className={r?.times?.length ? "work" : ""}
                                  title={`${dayNames[d]}: ${r?.times?.length ? r.times.join(" – ") : "folga"}`}
                                >
                                  {dayShort[d]}
                                </i>
                              );
                            })}
                        {cyclic && rows.length > 8 && <small>+{rows.length - 8}</small>}
                      </span>
                    </td>
                    <td className="sch-typical">{typical(rows)}</td>
                    <td className="num">
                      <strong>{hh(total)}</strong>
                      <small>{cyclic ? `por ciclo` : "por semana"}</small>
                    </td>
                    <td className="num">
                      <span className={`sch-people ${people ? "" : "none"}`}>
                        <Users size={13} /> {people}
                      </span>
                    </td>
                    <td className="sch-row-actions">
                      <button className="link" onClick={() => onEdit(s)}>
                        <Pencil size={14} /> Editar horário
                      </button>
                      <button
                        type="button"
                        className="icon"
                        title="Duplicar jornada"
                        aria-label={`Duplicar ${s.name}`}
                        onClick={() => setDuplicate(s)}
                      >
                        <CopyPlus size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!list.length && (
            <p className="sch-empty">
              {schedules.length
                ? "Nenhuma jornada encontrada com esses filtros."
                : "Nenhuma jornada cadastrada. Clique em Nova jornada para começar."}
            </p>
          )}
        </div>
      </section>
      {duplicate && (
        <ConfirmDialog
          title="Duplicar jornada?"
          message={`Será aberta uma cópia de “${duplicate.name}” para você ajustar. A jornada original não muda e nada é salvo até você clicar em Salvar jornada.`}
          confirmLabel="Sim, duplicar"
          onCancel={() => setDuplicate(null)}
          onConfirm={() => {
            const s = duplicate;
            setDuplicate(null);
            onDuplicate(s);
          }}
        />
      )}
    </>
  );
}
