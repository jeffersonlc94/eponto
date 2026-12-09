import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Download,
  Printer,
  FileText,
  CircleAlert,
  CircleCheck,
  CalendarDays,
  Columns3,
  RefreshCw,
  Check,
} from "lucide-react";
import {
  ApuracaoGrid,
  columnGroups,
  formatMinutes,
  HourFormat,
} from "./ApuracaoGrid";
import "./apuracao.css";

const dateLabel = (date: string) => date.split("-").reverse().join("/");
const initials = (name: string) =>
  name
    .split(" ")
    .filter((n) => /^[A-Za-zÀ-ÿ]/.test(n))
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
const hasIssue = (r: any) =>
  !r.future &&
  (r.pending ||
    r.absence ||
    r.dsrLost ||
    r.missing > 0 ||
    r.late > 0 ||
    r.extra > 0);
const remembered = (key: string, fallback: any) => {
  try {
    const value = localStorage.getItem("eponto.apuracao." + key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};
const remember = (key: string, value: any) => {
  try {
    localStorage.setItem("eponto.apuracao." + key, JSON.stringify(value));
  } catch {}
};
const filters: any = {
  all: () => true,
  issues: hasIssue,
  pending: (r: any) => r.pending,
  missing: (r: any) => !r.future && (r.absence || r.dsrLost || r.missing > 0),
  extra: (r: any) => !r.future && r.extra > 0,
  justified: (r: any) => r.abono || r.justificationLabels,
};
const modeNames: any = {
  all: "Todos os dias",
  issues: "Inconsistências",
  pending: "Conferir batidas",
  missing: "Faltas e atrasos",
  extra: "Extras",
  justified: "Justificados",
};

function EmployeePicker({ people, activeId, visited, busy, onSelect }: any) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) =>
      !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const active = people.find((e: any) => e.id === activeId);
  const found = people.filter((e: any) =>
    `${e.name} ${e.registration || ""} ${e.department || ""}`
      .toLocaleLowerCase("pt-BR")
      .includes(query.toLocaleLowerCase("pt-BR")),
  );
  return (
    <div className="ap-team" ref={box}>
      <button
        type="button"
        className="ap-team-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen(!open)}
      >
        <span className="ap-person-initials" aria-hidden="true">
          {initials(active?.name || "")}
        </span>
        <span className="ap-person-text">
          <strong>{active?.name}</strong>
          <small>
            {[
              active?.registration && `Matrícula ${active.registration}`,
              active?.department,
              active?.job,
            ]
              .filter(Boolean)
              .join(" · ") || "Sem departamento"}
          </small>
        </span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="ap-team-popover">
          <label className="ap-team-search">
            <Search size={14} />
            <input
              autoFocus
              placeholder="Buscar por nome, matrícula ou departamento"
              aria-label="Encontrar funcionário na consulta"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
                if (e.key === "Enter" && found[0]) {
                  setOpen(false);
                  found[0].id !== activeId && onSelect(found[0].id);
                }
              }}
            />
          </label>
          <div className="ap-team-list" role="listbox">
            {found.map((employee: any) => {
              const pending = visited[employee.id];
              return (
                <button
                  type="button"
                  role="option"
                  key={employee.id}
                  aria-selected={employee.id === activeId}
                  className={employee.id === activeId ? "is-active" : ""}
                  data-employee={employee.id}
                  onClick={() => {
                    setOpen(false);
                    employee.id !== activeId && onSelect(employee.id);
                  }}
                >
                  <span className="ap-person-text">
                    <strong>{employee.name}</strong>
                    <small>
                      {employee.department || "Sem departamento"}
                    </small>
                  </span>
                  {pending > 0 && (
                    <em className="has-pending">{pending} a conferir</em>
                  )}
                  {pending === 0 && <em className="no-pending">Conferido</em>}
                  {employee.id === activeId && <Check size={15} />}
                </button>
              );
            })}
            {!found.length && <p className="muted">Nenhum nome encontrado.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

export function ApuracaoWorkspace({
  report,
  employees,
  selection,
  activeId,
  busy,
  canManage,
  onSelect,
  onFilters,
  onReview,
  onJustify,
  onExport,
}: any) {
  const [mode, setMode] = useState(selection.onlyIssues ? "issues" : "all");
  const [expanded, setExpanded] = useState("");
  const [visited, setVisited] = useState<any>({});
  const [format, setFormat] = useState<HourFormat>(() =>
    remembered("format", "hhmm"),
  );
  const [groups, setGroups] = useState<any>(() =>
    remembered("groups", {
      apuracao: true,
      calculo: false,
      banco: true,
      ajuste: false,
    }),
  );
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setVisited((current: any) => ({
      ...current,
      [report.employee.id]: report.rows.filter((r: any) => r.pending).length,
    }));
  }, [report]);
  useEffect(() => {
    setExpanded("");
  }, [activeId]);
  const people = selection.ids
    .map((id: string) => employees.find((e: any) => e.id === id))
    .filter(Boolean);
  const index = people.findIndex((e: any) => e.id === activeId);
  const go = (step: number) => {
    const next = people[index + step];
    if (next && !busy) onSelect(next.id);
  };
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight"))
        return;
      e.preventDefault();
      go(e.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  const bankEnabled = report.bankClosing != null;
  const shownGroups = { ...groups, banco: groups.banco && bankEnabled };
  const counts: any = Object.fromEntries(
    Object.keys(filters).map((key) => [
      key,
      report.rows.filter(filters[key]).length,
    ]),
  );
  const rows = report.rows.filter(
    (r: any) => filters[mode](r),
  );
  const fmt = (n: number) => formatMinutes(n, format);
  const total = (key: string) =>
    report.rows.reduce((n: number, r: any) => n + (r[key] || 0), 0);
  const selectMode = (value: string) => {
    setMode(value);
    setExpanded("");
  };
  const setGroup = (key: string, on: boolean) => {
    const next = { ...groups, [key]: on };
    setGroups(next);
    remember("groups", next);
  };
  const nextPending = () => {
    const pending = report.rows.filter((r: any) => r.pending);
    if (!pending.length) return;
    const current = pending.findIndex((r: any) => r.date === expanded);
    const next = pending[(current + 1) % pending.length];
    setMode("pending");
    setExpanded(next.date);
    requestAnimationFrame(() =>
      root.current
        ?.querySelector(`[data-date="${next.date}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };
  const scope = [
    ["Departamento", selection.department],
    ["Cargo", selection.job],
    ["Jornada", selection.schedule ? "selecionada" : ""],
  ];
  return (
    <div className="ap-workspace" ref={root} aria-busy={busy}>
      <div className="ap-workspace-top">
        <button
          type="button"
          className="secondary ap-change-filters"
          onClick={onFilters}
          disabled={busy}
        >
          <SlidersHorizontal size={15} />
          Alterar filtros
        </button>
        <div className="ap-scope">
          <span className="ap-period">
            <CalendarDays size={15} />
            {dateLabel(selection.from)} a {dateLabel(selection.to)}
          </span>
          <span className="ap-scope-filters">
            {scope.map(([label, value]) => (
              <span key={label} className={value ? "is-set" : ""}>
                {label}: {value || (label === "Jornada" ? "todas" : "todos")}
              </span>
            ))}
          </span>
        </div>
        <label className="ap-format">
          <span className="sr-only">Formato das horas</span>
          <select
            aria-label="Formato das horas"
            value={format}
            onChange={(e) => {
              setFormat(e.target.value as HourFormat);
              remember("format", e.target.value);
            }}
          >
            <option value="hhmm">Horas (00:00)</option>
            <option value="decimal">Horas decimais</option>
          </select>
        </label>
      </div>
      <div className="ap-employee-heading">
        <h2 className="sr-only">{report.employee.name}</h2>
        <EmployeePicker
          people={people}
          activeId={activeId}
          visited={visited}
          busy={busy}
          onSelect={onSelect}
        />
        <div className="ap-person-pager" title="Alt + ← / Alt + →">
          <button
            type="button"
            className="icon"
            aria-label="Funcionário anterior"
            disabled={busy || index <= 0}
            onClick={() => go(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            {index + 1} de {people.length}
          </span>
          <button
            type="button"
            className="icon"
            aria-label="Próximo funcionário"
            disabled={busy || index >= people.length - 1}
            onClick={() => go(1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <details className="ap-menu ap-columns">
          <summary>
            <Columns3 size={15} />
            Exibir
            <ChevronDown size={13} />
          </summary>
          <div>
            {Object.keys(columnGroups).map((key) => (
              <label
                key={key}
                className={key === "banco" && !bankEnabled ? "is-off" : ""}
              >
                <input
                  type="checkbox"
                  checked={!!shownGroups[key]}
                  disabled={key === "banco" && !bankEnabled}
                  onChange={(e) => setGroup(key, e.target.checked)}
                />
                {columnGroups[key]}
                {key === "banco" && !bankEnabled && (
                  <small>Ative em Configurações</small>
                )}
              </label>
            ))}
          </div>
        </details>
        <details className="ap-menu ap-export">
          <summary>
            <Download size={15} />
            Exportar
            <ChevronDown size={13} />
          </summary>
          <div>
            {[
              ["preview", "Visualizar / imprimir", Printer],
              ["excel", "Planilha Excel", Download],
              ["pdf", "PDF do cartão", FileText],
            ].map(([value, label, Icon]: any) => (
              <button
                type="button"
                key={value}
                disabled={busy}
                onClick={(e) => {
                  e.currentTarget.closest("details")?.removeAttribute("open");
                  onExport(value);
                }}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </div>
        </details>
        <button
          type="button"
          className="icon ap-refresh"
          aria-label="Recalcular apuração"
          title="Recalcular apuração"
          disabled={busy}
          onClick={() => onSelect(activeId)}
        >
          <RefreshCw size={15} />
        </button>
      </div>
      <dl className="ap-metrics" aria-label="Totais do período">
        {[
          ["Trabalhadas", fmt(total("worked")), ""],
          ["Faltas e atrasos", fmt(total("missing")), total("missing") ? "is-negative" : ""],
          ["Extras", fmt(total("extra")), total("extra") ? "is-positive" : ""],
          ["Abono", fmt(total("abono")), ""],
          ...(bankEnabled
            ? [
                [
                  "Saldo anterior",
                  fmt(report.bankOpening),
                  report.bankOpening < 0 ? "is-negative" : report.bankOpening ? "is-positive" : "",
                ],
                [
                  "Saldo do banco",
                  fmt(report.bankClosing),
                  report.bankClosing < 0 ? "is-negative" : report.bankClosing ? "is-positive" : "",
                ],
              ]
            : []),
        ].map(([label, value, tone]) => (
          <div key={label} className={tone}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        {counts.pending > 0 && (
          <div className="is-partial">
            <dt>Situação</dt>
            <dd>Totais parciais</dd>
          </div>
        )}
      </dl>
      <div className="ap-day-toolbar">
        <div className="ap-day-filters" role="group" aria-label="Filtrar dias">
          {Object.keys(modeNames).map((key) => (
            <button
              key={key}
              type="button"
              data-filter={key}
              aria-pressed={mode === key}
              className={key === "pending" && counts.pending ? "is-alert" : ""}
              disabled={!counts[key] && mode !== key && key !== "all"}
              onClick={() => selectMode(key)}
            >
              {modeNames[key]}
              <span>{counts[key]}</span>
            </button>
          ))}
        </div>
      </div>
      {counts.pending > 0 ? (
        <div className="ap-review-bar is-warning" role="status">
          <CircleAlert size={17} />
          <span>
            <strong>{counts.pending} dia(s) com batidas para conferir.</strong>{" "}
            Os totais ficam parciais até a revisão.
          </span>
          <button type="button" disabled={busy} onClick={nextPending}>
            Próxima pendência
            <ArrowRight size={14} />
          </button>
        </div>
      ) : (
        <div className="ap-review-bar is-ok" role="status">
          <CircleCheck size={16} />
          <span>Todas as batidas do período estão em sequência.</span>
        </div>
      )}
      <div className={busy ? "ap-day-content is-loading" : "ap-day-content"}>
        {busy && (
          <div className="ap-loading" role="status">
            <RefreshCw size={16} />
            Atualizando apuração…
          </div>
        )}
        {rows.length > 0 ? (
          <ApuracaoGrid
            rows={rows}
            allRows={report.rows}
            groups={shownGroups}
            format={format}
            canManage={canManage}
            expanded={expanded}
            onToggle={(date: string) =>
              setExpanded(expanded === date ? "" : date)
            }
            onReview={onReview}
            onJustify={onJustify}
          />
        ) : (
          <div className="ap-empty-days">
            <CircleCheck size={26} />
            <strong>
              {mode === "all"
                ? "Nenhum dia neste período"
                : `Nada em “${modeNames[mode]}” para este funcionário`}
            </strong>
            <button
              type="button"
              className="secondary"
              onClick={() => selectMode("all")}
            >
              Mostrar todos os dias
            </button>
          </div>
        )}
      </div>
      <footer className="ap-desk-footer">
        <span className="ap-legend">
          <i className="lg-adjusted" /> Incluída em revisão (I)
          <i className="lg-missing" /> Batida faltante (--:--)
          <i className="lg-late" /> Sequência a conferir
          <i className="lg-holiday" /> Feriado
          <b className="lg-text">Vermelho</b> fora do previsto (+10 min)
        </span>
        <span>
          Clique no dia para detalhes
          {canManage ? ", no horário para revisar ou no lápis para ajustar" : ""}.
        </span>
      </footer>
    </div>
  );
}
