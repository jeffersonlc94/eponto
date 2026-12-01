import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  Users,
  CalendarDays,
  Check,
  ChevronDown,
  X,
  Building2,
  BriefcaseBusiness,
  Clock3,
  RotateCcw,
  ArrowRight,
} from "lucide-react";

const localDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const presetRange = (kind: string) => {
  const now = new Date();
  if (kind === "previous")
    return [
      new Date(now.getFullYear(), now.getMonth() - 1, 1),
      new Date(now.getFullYear(), now.getMonth(), 0),
    ].map(localDate);
  if (kind === "30")
    return [
      new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29),
      now,
    ].map(localDate);
  if (kind === "week") {
    const start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return [start, now].map(localDate);
  }
  return [
    new Date(now.getFullYear(), now.getMonth(), 1),
    new Date(now.getFullYear(), now.getMonth() + 1, 0),
  ].map(localDate);
};
const presets = [
  ["current", "Este mês"],
  ["previous", "Mês anterior"],
  ["week", "Esta semana"],
  ["30", "Últimos 30 dias"],
];
const days = (from: string, to: string) =>
  from && to && from <= to
    ? Math.round(
        (Date.parse(to + "T12:00:00") - Date.parse(from + "T12:00:00")) /
          86400000,
      ) + 1
    : 0;

function PeoplePicker({ matches, selected, setSelected }: any) {
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) =>
      box.current?.open &&
      !box.current.contains(e.target as Node) &&
      box.current.removeAttribute("open");
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const visible = matches.filter((e: any) =>
    `${e.name} ${e.registration || ""} ${e.clockId || ""}`
      .toLocaleLowerCase("pt-BR")
      .includes(query.toLocaleLowerCase("pt-BR")),
  );
  const chosen = matches.filter((e: any) => selected.includes(e.id));
  const allVisible =
    visible.length > 0 && visible.every((e: any) => selected.includes(e.id));
  return (
    <details className="apf-people" ref={box}>
      <summary className="apf-control">
        <Users size={16} />
        <span className="apf-people-value">
          {chosen.length === 0 ? (
            <span className="apf-placeholder">
              Todas as pessoas do filtro ({matches.length})
            </span>
          ) : (
            chosen.slice(0, 3).map((person: any) => (
              <span className="apf-chip" key={person.id}>
                {person.name.split(" ").slice(0, 2).join(" ")}
                <button
                  type="button"
                  aria-label={`Remover ${person.name} da seleção`}
                  onClick={(e) => {
                    e.preventDefault();
                    setSelected((c: string[]) =>
                      c.filter((id) => id !== person.id),
                    );
                  }}
                >
                  <X size={12} />
                </button>
              </span>
            ))
          )}
          {chosen.length > 3 && (
            <span className="apf-more">+{chosen.length - 3}</span>
          )}
        </span>
        <ChevronDown size={16} className="apf-caret" />
      </summary>
      <div className="apf-people-popover">
        <label className="apf-search">
          <Search size={15} />
          <input
            aria-label="Buscar funcionário"
            placeholder="Buscar por nome, matrícula ou ID do relógio"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="apf-people-actions">
          <span>
            {visible.length} de {matches.length} pessoa(s)
          </span>
          <button
            type="button"
            className="link"
            disabled={!visible.length}
            onClick={() =>
              setSelected((current: string[]) =>
                allVisible
                  ? current.filter(
                      (id) => !visible.some((e: any) => e.id === id),
                    )
                  : [
                      ...new Set([
                        ...current,
                        ...visible.map((e: any) => e.id),
                      ]),
                    ],
              )
            }
          >
            {allVisible ? "Desmarcar exibidos" : "Marcar exibidos"}
          </button>
          {chosen.length > 0 && (
            <button
              type="button"
              className="link"
              onClick={() => setSelected([])}
            >
              Limpar seleção
            </button>
          )}
        </div>
        <div className="apf-people-list">
          {visible.map((e: any) => (
            <label className="employee-choice" key={e.id}>
              <input
                type="checkbox"
                value={e.id}
                checked={selected.includes(e.id)}
                onChange={(ev) =>
                  setSelected((current: string[]) =>
                    ev.target.checked
                      ? [...current, e.id]
                      : current.filter((id) => id !== e.id),
                  )
                }
              />
              <span>
                <strong>{e.name}</strong>
                <small>
                  {[
                    e.registration && `Matrícula ${e.registration}`,
                    e.department,
                    e.job,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Sem departamento informado"}
                </small>
              </span>
              {selected.includes(e.id) && (
                <Check size={15} className="ap-choice-check" />
              )}
            </label>
          ))}
          {!visible.length && (
            <p className="muted">Nenhum funcionário encontrado.</p>
          )}
        </div>
      </div>
    </details>
  );
}

export function ApuracaoFilters({
  employees,
  schedules,
  assignments,
  company,
  initial,
  busy,
  onSearch,
}: any) {
  const [department, setDepartment] = useState(initial?.department || "");
  const [job, setJob] = useState(initial?.job || "");
  const [schedule, setSchedule] = useState(initial?.schedule || "");
  const [selected, setSelected] = useState<string[]>(
    initial?.picked || initial?.ids || [],
  );
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [onlyIssues, setOnlyIssues] = useState(initial?.onlyIssues || false);
  const [error, setError] = useState("");
  const options = (field: string) =>
    Array.from(
      new Set<string>(employees.map((e: any) => e[field]).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const matchesSchedule = (employee: any) => {
    if (!schedule) return true;
    const links = assignments
      .filter((a: any) => a.employeeId === employee.id && a.effective <= to)
      .sort((a: any, b: any) => b.effective.localeCompare(a.effective));
    const atStart = links.find((a: any) => a.effective <= from);
    return (
      (atStart?.scheduleId || employee.scheduleId) === schedule ||
      links.some((a: any) => a.effective > from && a.scheduleId === schedule)
    );
  };
  const matches = employees
    .filter(
      (e: any) =>
        (!department || e.department === department) &&
        (!job || e.job === job) &&
        matchesSchedule(e),
    )
    .sort((a: any, b: any) => a.name.localeCompare(b.name, "pt-BR"));
  const picked = matches.filter((e: any) => selected.includes(e.id));
  const chosen = picked.length ? picked : matches;
  const total = days(from, to);
  const activePreset = presets.find(([kind]) => {
    const [a, b] = presetRange(kind);
    return a === from && b === to;
  })?.[0];
  const refined = !!(department || job || schedule || picked.length);
  return (
    <form
      className="apuration-filter apf"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        setError("");
        if (!from || !to || from > to) {
          setError("Confira o início e o fim do período.");
          return;
        }
        if (!chosen.length) {
          setError("Nenhum funcionário corresponde aos filtros escolhidos.");
          return;
        }
        onSearch({
          ids: chosen.map((e: any) => e.id),
          picked: picked.map((e: any) => e.id),
          from,
          to,
          department,
          job,
          schedule,
          onlyIssues,
        });
      }}
    >
      <div className="apf-heading">
        <div>
          <h2>Filtros da apuração</h2>
          <p>
            Sem pessoas marcadas, a apuração inclui todos os funcionários dos
            filtros.
          </p>
        </div>
        {refined && (
          <button
            type="button"
            className="link apf-reset"
            onClick={() => {
              setDepartment("");
              setJob("");
              setSchedule("");
              setSelected([]);
            }}
          >
            <RotateCcw size={14} />
            Limpar filtros
          </button>
        )}
      </div>
      <section className="apf-section" aria-label="Quem será apurado">
        <div className="apf-grid">
          <label>
            <span>
              <Building2 size={14} /> Departamento
            </span>
            <select
              name="department"
              className="apf-control"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            >
              <option value="">Todos os departamentos</option>
              {options("department").map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            <span>
              <BriefcaseBusiness size={14} /> Cargo
            </span>
            <select
              name="job"
              className="apf-control"
              value={job}
              onChange={(e) => setJob(e.target.value)}
            >
              <option value="">Todos os cargos</option>
              {options("job").map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            <span>
              <Clock3 size={14} /> Jornada
            </span>
            <select
              name="schedule"
              className="apf-control"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
            >
              <option value="">Todas as jornadas</option>
              {schedules.map((s: any) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="apf-field apf-wide">
            <span>
              <Users size={14} /> Pessoas
            </span>
            <PeoplePicker
              matches={matches}
              selected={selected}
              setSelected={setSelected}
            />
          </div>
        </div>
      </section>
      <section className="apf-section ap-query-period" aria-label="Período">
        <div className="apf-period">
          <label>
            <span>
              <CalendarDays size={14} /> Início
            </span>
            <input
              name="from"
              type="date"
              className="apf-control"
              required
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            <span>Fim</span>
            <input
              name="to"
              type="date"
              className="apf-control"
              required
              min={from}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <div className="apf-presets" role="group" aria-label="Atalhos de período">
            {presets.map(([kind, label]) => (
              <button
                type="button"
                key={kind}
                aria-pressed={activePreset === kind}
                onClick={() => {
                  const [a, b] = presetRange(kind);
                  setFrom(a);
                  setTo(b);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="apuration-only-issues apf-check">
          <input
            name="onlyIssues"
            type="checkbox"
            checked={onlyIssues}
            onChange={(e) => setOnlyIssues(e.target.checked)}
          />
          <span>
            Mostrar apenas inconsistências
            <small>Abre a apuração filtrada em faltas, atrasos, extras e batidas pendentes.</small>
          </span>
        </label>
      </section>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <div className="apf-footer">
        <p>
          <strong>
            {chosen.length} funcionário{chosen.length !== 1 ? "s" : ""}
          </strong>{" "}
          {picked.length ? "selecionado(s)" : "no filtro"}
          {total > 0 && (
            <>
              {" "}
              · <strong>{total}</strong> dia{total !== 1 ? "s" : ""}
            </>
          )}
          {company?.name && <span className="apf-company">{company.name}</span>}
        </p>
        <button disabled={busy || !chosen.length || !total}>
          {busy ? "Preparando…" : "Abrir apuração"}
          <ArrowRight size={17} />
        </button>
      </div>
    </form>
  );
}
