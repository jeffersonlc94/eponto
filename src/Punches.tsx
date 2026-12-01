import React, { useState } from "react";
import {
  Search,
  CalendarDays,
  Fingerprint,
  Users,
  TriangleAlert,
  UserPlus,
  Rows3,
  List,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  History,
  Cpu,
} from "lucide-react";
import "./punches.css";

const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const range = (kind: string) => {
  const now = new Date();
  if (kind === "today") return [localDate(now), localDate(now)];
  if (kind === "week") {
    const start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return [localDate(start), localDate(now)];
  }
  if (kind === "previous")
    return [
      localDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      localDate(new Date(now.getFullYear(), now.getMonth(), 0)),
    ];
  return [
    localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    localDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  ];
};
const presets = [
  ["today", "Hoje"],
  ["week", "Esta semana"],
  ["month", "Este mês"],
  ["previous", "Mês anterior"],
];
const br = (date: string) => date.split("-").reverse().join("/");
const dayTitle = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
const time = (r: any) => String(r.DateTime || "").slice(11, 16) || "—";
const initials = (name: string) =>
  name
    .split(" ")
    .filter((n) => /^[A-Za-zÀ-ÿ]/.test(n))
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
const PAGE = 40;

export function PunchesPage({ state, employees, canManage, onNewEmployee }: any) {
  // Abre no mês atual; se não houver batidas nele, no mês da batida mais recente.
  const [initialFrom, initialTo] = (() => {
    const [a, b] = range("month");
    const latest = state.records.reduce(
      (m: string, r: any) => (r.date > m ? r.date : m),
      "",
    );
    if (!latest || latest >= a) return [a, b];
    const [y, mo] = latest.split("-").map(Number);
    return [
      localDate(new Date(y, mo - 1, 1)),
      localDate(new Date(y, mo, 0)),
    ];
  })();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [person, setPerson] = useState("");
  const [department, setDepartment] = useState("");
  const [device, setDevice] = useState("");
  const [situation, setSituation] = useState("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState("days");
  const [tab, setTab] = useState("punches");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState("");
  const byClock = new Map(employees.map((e: any) => [e.clockId, e]));
  const deviceName = (code: string) =>
    state.devices?.find((d: any) => d.code === code)?.name || "";
  const reset = () => {
    setPage(0);
    setOpen("");
  };
  const q = query.toLocaleLowerCase("pt-BR");
  const records = state.records
    .filter((r: any) => {
      const e: any = byClock.get(r.EnNo);
      return (
        r.date >= from &&
        r.date <= to &&
        (!person || e?.id === person) &&
        (!department || e?.department === department) &&
        (!device || r.TMNo === device) &&
        (!situation ||
          (situation === "alerts" && r.flags.length > 0) ||
          (situation === "unknown" && !e) ||
          (situation === "ok" && !r.flags.length && e)) &&
        (!q ||
          `${e?.name || ""} ${r.EnNo} ${r.TMNo} ${deviceName(r.TMNo)} ${r.DateTime} ${r.flags.join(" ")}`
            .toLocaleLowerCase("pt-BR")
            .includes(q))
      );
    })
    .sort((a: any, b: any) => String(b.DateTime).localeCompare(String(a.DateTime)));
  const inPeriod = state.records.filter(
    (r: any) => r.date >= from && r.date <= to,
  );
  const unknownIds = [
    ...new Set(
      inPeriod.filter((r: any) => !byClock.has(r.EnNo)).map((r: any) => r.EnNo),
    ),
  ] as string[];
  const stats = [
    ["Marcações", inPeriod.length, Fingerprint, ""],
    [
      "Funcionários com batida",
      new Set(inPeriod.filter((r: any) => byClock.has(r.EnNo)).map((r: any) => r.EnNo)).size,
      Users,
      "",
    ],
    [
      "Com alerta",
      inPeriod.filter((r: any) => r.flags.length).length,
      TriangleAlert,
      "warn",
    ],
    ["IDs sem cadastro", unknownIds.length, UserPlus, unknownIds.length ? "bad" : ""],
  ];
  // Agrupa por dia e funcionário, como um espelho das batidas.
  const groups: any[] = [];
  for (const r of records) {
    const e: any = byClock.get(r.EnNo);
    const key = `${r.date}|${r.EnNo}`;
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, date: r.date, employee: e, clockId: r.EnNo, punches: [] };
      groups.push(g);
    }
    g.punches.push(r);
  }
  groups.forEach((g) =>
    g.punches.sort((a: any, b: any) => String(a.DateTime).localeCompare(String(b.DateTime))),
  );
  const items = view === "days" ? groups : records;
  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  const current = Math.min(page, pages - 1);
  const shown = items.slice(current * PAGE, (current + 1) * PAGE);
  const adjustments = state.adjustments
    .filter((a: any) => {
      const e = employees.find((x: any) => x.id === a.employeeId);
      return (
        a.date >= from &&
        a.date <= to &&
        (!person || a.employeeId === person) &&
        (!department || e?.department === department)
      );
    })
    .sort((a: any, b: any) => b.date.localeCompare(a.date));
  const activePreset = presets.find(([k]) => {
    const [a, b] = range(k);
    return a === from && b === to;
  })?.[0];
  return (
    <section className="panel pch">
      <div className="pch-filters">
        <div className="pch-period">
          <CalendarDays size={16} />
          <input
            type="date"
            aria-label="De"
            value={from}
            max={to}
            onChange={(e) => {
              setFrom(e.target.value);
              reset();
            }}
          />
          <span>até</span>
          <input
            type="date"
            aria-label="Até"
            value={to}
            min={from}
            onChange={(e) => {
              setTo(e.target.value);
              reset();
            }}
          />
          <div className="pch-presets" role="group" aria-label="Atalhos de período">
            {presets.map(([k, text]) => (
              <button
                key={k}
                type="button"
                aria-pressed={activePreset === k}
                onClick={() => {
                  const [a, b] = range(k);
                  setFrom(a);
                  setTo(b);
                  reset();
                }}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
        <div className="pch-selects">
          <select
            aria-label="Funcionário"
            value={person}
            onChange={(e) => {
              setPerson(e.target.value);
              reset();
            }}
          >
            <option value="">Todos os funcionários</option>
            {[...employees]
              .sort((a: any, b: any) => a.name.localeCompare(b.name, "pt-BR"))
              .map((e: any) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
          </select>
          <select
            aria-label="Departamento"
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              reset();
            }}
          >
            <option value="">Todos os departamentos</option>
            {[...new Set(employees.map((e: any) => e.department).filter(Boolean))]
              .sort()
              .map((d: any) => (
                <option key={d}>{d}</option>
              ))}
          </select>
          <select
            aria-label="Equipamento"
            value={device}
            onChange={(e) => {
              setDevice(e.target.value);
              reset();
            }}
          >
            <option value="">Todos os equipamentos</option>
            {[...new Set(state.records.map((r: any) => r.TMNo))].map((d: any) => (
              <option key={d} value={d}>
                {deviceName(d) ? `${deviceName(d)} (${d})` : `Equipamento ${d}`}
              </option>
            ))}
          </select>
          <label className="pch-search">
            <Search size={15} />
            <input
              placeholder="Buscar nome, ID, horário ou alerta"
              aria-label="Buscar marcação"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                reset();
              }}
            />
          </label>
        </div>
      </div>
      <dl className="pch-stats">
        {stats.map(([label, value, Icon, tone]: any) => (
          <div key={label} className={tone}>
            <Icon size={18} />
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {unknownIds.length > 0 && (
        <div className="pch-unknown">
          <UserPlus size={17} />
          <span>
            Há marcações de {unknownIds.length === 1 ? "um ID" : "IDs"} do
            relógio sem funcionário cadastrado. Elas ficam guardadas e entram na
            apuração assim que o cadastro existir.
          </span>
          <div>
            {unknownIds.slice(0, 6).map((id) =>
              canManage ? (
                <button
                  key={id}
                  type="button"
                  className="secondary"
                  onClick={() => onNewEmployee(id)}
                  title={`Cadastrar funcionário com ID do relógio ${id}`}
                >
                  Cadastrar ID {id}
                </button>
              ) : (
                <b key={id}>ID {id}</b>
              ),
            )}
          </div>
        </div>
      )}
      <div className="pch-bar">
        <div className="pch-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === "punches"}
            onClick={() => setTab("punches")}
          >
            <Fingerprint size={15} /> Marcações <span>{records.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={tab === "reviews"}
            onClick={() => setTab("reviews")}
          >
            <History size={15} /> Revisões <span>{adjustments.length}</span>
          </button>
        </div>
        {tab === "punches" && (
          <div className="pch-right">
            <div className="pch-chips" role="group" aria-label="Situação">
              {[
                ["", "Todas"],
                ["alerts", "Com alerta"],
                ["unknown", "Sem cadastro"],
                ["ok", "Sem alerta"],
              ].map(([v, text]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={situation === v}
                  onClick={() => {
                    setSituation(v);
                    reset();
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
            <div className="pch-view" role="group" aria-label="Visualização">
              <button
                type="button"
                aria-pressed={view === "days"}
                title="Batidas agrupadas por dia e funcionário"
                onClick={() => {
                  setView("days");
                  reset();
                }}
              >
                <Rows3 size={15} /> Por dia
              </button>
              <button
                type="button"
                aria-pressed={view === "list"}
                title="Cada registro do relógio em uma linha"
                onClick={() => {
                  setView("list");
                  reset();
                }}
              >
                <List size={15} /> Lista
              </button>
            </div>
          </div>
        )}
      </div>
      {tab === "punches" ? (
        <>
          {!items.length ? (
            <div className="pch-empty">
              <Fingerprint size={28} />
              <strong>Nenhuma marcação encontrada</strong>
              <p>
                {state.records.length
                  ? "Ajuste o período ou os filtros. As marcações aparecem aqui depois de importar os arquivos do relógio."
                  : "Importe os arquivos TXT do relógio em Importar marcações para ver as batidas aqui."}
              </p>
            </div>
          ) : view === "days" ? (
            <div className="table-wrap">
              <table className="pch-table">
                <thead>
                  <tr>
                    <th>Dia</th>
                    <th>Funcionário</th>
                    <th>Batidas</th>
                    <th>Equipamento</th>
                    <th>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((g: any, i: number) => {
                    const alerts = [
                      ...new Set(g.punches.flatMap((p: any) => p.flags)),
                    ] as string[];
                    const newDay = i === 0 || shown[i - 1].date !== g.date;
                    const devices = [...new Set(g.punches.map((p: any) => p.TMNo))] as string[];
                    return (
                      <tr key={g.key} className={newDay ? "is-new-day" : ""}>
                        <td className="pch-day">
                          {newDay && (
                            <>
                              <b>{br(g.date)}</b>
                              <small>{dayTitle(g.date).split(",")[0]}</small>
                            </>
                          )}
                        </td>
                        <td>
                          <span className="pch-person">
                            <span className="pch-avatar">
                              {g.employee?.photo ? (
                                <img src={g.employee.photo} alt="" />
                              ) : g.employee ? (
                                initials(g.employee.name)
                              ) : (
                                "?"
                              )}
                            </span>
                            <span>
                              <strong>
                                {g.employee?.name || "Sem cadastro"}
                              </strong>
                              <small>ID do relógio {g.clockId}</small>
                            </span>
                          </span>
                        </td>
                        <td>
                          <span className="pch-times">
                            {g.punches.map((p: any) => (
                              <span
                                key={p.id || p.key}
                                className={p.flags.length ? "has-flag" : ""}
                                title={
                                  p.flags.length
                                    ? p.flags.join(", ")
                                    : `Registro ${p.No} · ${p.DateTime}`
                                }
                              >
                                {time(p)}
                              </span>
                            ))}
                            {g.punches.length % 2 === 1 && (
                              <em title="Quantidade ímpar de batidas no dia">
                                ímpar
                              </em>
                            )}
                          </span>
                        </td>
                        <td className="pch-muted">
                          {devices
                            .map((d) => deviceName(d) || `Equip. ${d}`)
                            .join(", ")}
                        </td>
                        <td>
                          {alerts.length ? (
                            <span className="pch-badge warn">
                              <TriangleAlert size={12} /> {alerts.join(", ")}
                            </span>
                          ) : !g.employee ? (
                            <span className="pch-badge bad">Sem cadastro</span>
                          ) : (
                            <span className="pch-badge">Original</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="pch-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Hora</th>
                    <th>Funcionário</th>
                    <th>Equipamento</th>
                    <th>Situação</th>
                    <th>
                      <span className="sr-only">Detalhes</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r: any) => {
                    const e: any = byClock.get(r.EnNo);
                    const id = r.id || r.key;
                    return (
                      <React.Fragment key={id}>
                        <tr>
                          <td className="pch-date">{br(r.date)}</td>
                          <td className="pch-hour">
                            {String(r.DateTime).slice(11, 19)}
                          </td>
                          <td>
                            <strong>{e?.name || "Sem cadastro"}</strong>
                            <small className="pch-sub">ID {r.EnNo}</small>
                          </td>
                          <td className="pch-muted">
                            <Cpu size={13} />{" "}
                            {deviceName(r.TMNo) || `Equipamento ${r.TMNo}`}
                          </td>
                          <td>
                            {r.flags.length ? (
                              <span className="pch-badge warn">
                                <TriangleAlert size={12} /> {r.flags.join(", ")}
                              </span>
                            ) : !e ? (
                              <span className="pch-badge bad">Sem cadastro</span>
                            ) : (
                              <span className="pch-badge">Original</span>
                            )}
                          </td>
                          <td className="pch-more">
                            <button
                              type="button"
                              className="icon"
                              aria-expanded={open === id}
                              aria-label="Ver registro original"
                              title="Ver registro original do arquivo"
                              onClick={() => setOpen(open === id ? "" : id)}
                            >
                              <ChevronDown size={16} />
                            </button>
                          </td>
                        </tr>
                        {open === id && (
                          <tr className="pch-raw">
                            <td colSpan={6}>
                              <dl>
                                <div>
                                  <dt>Nº no arquivo</dt>
                                  <dd>{r.No}</dd>
                                </div>
                                <div>
                                  <dt>Linha</dt>
                                  <dd>{r.line}</dd>
                                </div>
                                <div>
                                  <dt>Nome no relógio</dt>
                                  <dd>{r.Name || "(vazio)"}</dd>
                                </div>
                                <div>
                                  <dt>GMNo / Mode</dt>
                                  <dd>
                                    {r.GMNo} / {r.Mode}
                                  </dd>
                                </div>
                              </dl>
                              <pre>{r.raw}</pre>
                              <small>
                                Registro original preservado — não pode ser
                                alterado ou excluído.
                              </small>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {items.length > PAGE && (
            <div className="pch-pager">
              <span>
                {current * PAGE + 1}–{Math.min((current + 1) * PAGE, items.length)}{" "}
                de {items.length} {view === "days" ? "dias/funcionários" : "registros"}
              </span>
              <button
                type="button"
                className="icon"
                aria-label="Página anterior"
                disabled={!current}
                onClick={() => setPage(current - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                {current + 1} / {pages}
              </span>
              <button
                type="button"
                className="icon"
                aria-label="Próxima página"
                disabled={current >= pages - 1}
                onClick={() => setPage(current + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      ) : !adjustments.length ? (
        <div className="pch-empty">
          <History size={28} />
          <strong>Nenhuma revisão no período</strong>
          <p>
            As revisões feitas na apuração (inclusão ou correção de batidas)
            aparecem aqui, com o original ao lado.
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="pch-table">
            <thead>
              <tr>
                <th>Dia</th>
                <th>Funcionário</th>
                <th>Original do relógio</th>
                <th>Após a revisão</th>
                <th>Justificativa</th>
                <th>Responsável</th>
              </tr>
            </thead>
            <tbody>
              {adjustments.map((a: any, i: number) => {
                const e = employees.find((x: any) => x.id === a.employeeId);
                const original = state.records
                  .filter((r: any) => r.EnNo === e?.clockId && r.date === a.date)
                  .map(time);
                return (
                  <tr key={a.id || i}>
                    <td className="pch-date">{br(a.date)}</td>
                    <td>
                      <strong>{e?.name || "Funcionário removido"}</strong>
                    </td>
                    <td>
                      <span className="pch-times muted">
                        {original.length ? (
                          original.map((t: string, j: number) => <span key={j}>{t}</span>)
                        ) : (
                          <em>sem batidas</em>
                        )}
                      </span>
                    </td>
                    <td>
                      <span className="pch-times">
                        {a.times.length ? (
                          a.times.map((t: string, j: number) => (
                            <span
                              key={j}
                              className={original.includes(t) ? "" : "is-added"}
                              title={original.includes(t) ? "" : "Incluída na revisão"}
                            >
                              {t}
                            </span>
                          ))
                        ) : (
                          <em>sem batidas</em>
                        )}
                      </span>
                    </td>
                    <td className="pch-reason">{a.reason}</td>
                    <td className="pch-muted">
                      {a.actor}
                      {a.at && (
                        <small className="pch-sub">
                          {new Date(a.at).toLocaleString("pt-BR")}
                        </small>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
