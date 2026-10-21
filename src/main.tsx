import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Users,
  Clock3,
  Upload,
  CalendarDays,
  FileText,
  BarChart3,
  Wallet,
  Settings,
  Database,
  ShieldCheck,
  LogOut,
  Sun,
  Moon,
  Plus,
  Search,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Download,
  ChevronRight,
  Fingerprint,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import "./style.css";
import { ScheduleEditor } from "./ScheduleEditor";
import { ApuracaoTable } from "./ApuracaoTable";
import { ReportViewer } from "./ReportViewer";
declare global {
  interface Window {
    api: { call: (a: string, d?: any) => Promise<any> };
  }
}
const fmt = (n: any) =>
  n == null
    ? "—"
    : `${n < 0 ? "-" : ""}${String(Math.floor(Math.abs(n) / 60)).padStart(2, "0")}:${String(Math.abs(n) % 60).padStart(2, "0")}`;
const today = new Date().toLocaleDateString("en-CA");
const menu = [
  ["Dashboard", LayoutDashboard],
  ["Funcionários", Users],
  ["Jornadas e escalas", Clock3],
  ["Importar marcações", Upload],
  ["Marcações", Fingerprint],
  ["Apuração de ponto", CalendarDays],
  ["Cartão de ponto", FileText],
  ["Relatórios", BarChart3],
  ["Banco de horas", Wallet],
  ["Usuários", ShieldCheck],
  ["Configurações", Settings],
  ["Backup", Database],
] as const;
function App() {
  const [auth, setAuth] = useState<any>(null),
    [recover, setRecover] = useState(false),
    [recoveryCode, setRecoveryCode] = useState(""),
    [summary, setSummary] = useState<any[]>([]),
    [setup, setSetup] = useState(false),
    [ready, setReady] = useState(false),
    [state, setState] = useState<any>(null),
    [page, setPage] = useState("Dashboard"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [dark, setDark] = useState(false),
    [modal, setModal] = useState<any>(null),
    [preview, setPreview] = useState<any>(null),
    [query, setQuery] = useState(""),
    [employeeId, setEmployeeId] = useState(""),
    [from, setFrom] = useState(today.slice(0, 7) + "-01"),
    [to, setTo] = useState(today),
    [report, setReport] = useState<any>(null),
    [pagination, setPagination] = useState(0),
    [department, setDepartment] = useState(""),
    [situation, setSituation] = useState(""),
    [device, setDevice] = useState(""),
    [viewer, setViewer] = useState<any>(null);
  async function call(a: string, d?: any) {
    const r = await window.api.call(a, d);
    if (!r.ok) throw Error(r.error);
    return r.data;
  }
  async function load() {
    const s = await call("state");
    setState(s);
    setSummary(await call("summary", { month: from.slice(0, 7) }));
    setEmployeeId((id) => id || s.employees[0]?.id || "");
  }
  async function act(fn: () => Promise<any>, message = "Salvo com sucesso.") {
    setBusy(true);
    setError("");
    try {
      await fn();
      if (message) setNotice(message);
      if (auth) await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!window.api) {
      setError(
        "Abra o aplicativo pelo comando npm run dev para acessar o banco local.",
      );
      setReady(true);
      return;
    }
    call("status")
      .then((s) => {
        setSetup(s.setup);
        setAuth(s.session);
        setReady(true);
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (auth) load().catch((e) => setError(e.message));
  }, [auth]);
  useEffect(() => {
    setQuery("");
    setPagination(0);
    setReport(null);
  }, [page, employeeId, from, to]);
  const field = (
    label: string,
    name: string,
    type = "text",
    required = false,
    options?: any[],
  ) => (
    <label key={name}>
      {label}
      {options ? (
        <select
          name={name}
          defaultValue={modal?.data?.[name] ?? ""}
          required={required}
        >
          <option value="">Selecionar</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          type={type}
          required={required}
          defaultValue={modal?.data?.[name] ?? ""}
        />
      )}
    </label>
  );
  const saveForm = (e: any) => {
    e.preventDefault();
    const data: any = {
      ...modal.data,
      ...Object.fromEntries(new FormData(e.target)),
    };
    if (modal.data?.id) data.id = modal.data.id;
    if (modal.type === "company") {
      data.autoBackup = data.autoBackup === "true";
      data.bankEnabled = data.bankEnabled === "true";
      data.compensateDelays = data.compensateDelays === "true";
      data.extraPercent = Number(data.extraPercent || 50);
      data.logo = modal.data?.logo;
    }
    if (modal.type === "employee") data.active = data.active !== "false";
    if (modal.type === "schedule") {
      data.days = data.days.split(",").map(Number);
      data.tolerance = +data.tolerance;
    }
    if (modal.type === "user")
      data.departments = data.departments
        ? data.departments.split(",").map((s: string) => s.trim())
        : [];
    if (modal.type === "adjust") {
      const keys = Object.keys(data)
        .filter((k) => /^time\d+$/.test(k))
        .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));
      const values = keys.map((k) => String(data[k]).trim());
      const last = values.reduce((last, v, i) => (v ? i : last), -1);
      if (values.slice(0, last + 1).some((v) => !v)) {
        setError(
          "Preencha as marcações em sequência, sem deixar horários intermediários vazios.",
        );
        return;
      }
      data.times = values.filter(Boolean);
      keys.forEach((k) => delete data[k]);
    }
    act(async () => {
      await call(
        modal.type === "adjust"
          ? "adjust"
          : modal.type === "user"
            ? "user"
            : "save",
        modal.type === "adjust" || modal.type === "user"
          ? data
          : { type: modal.type, data },
      );
      setModal(null);
      if (modal.type === "adjust" && report)
        setReport(
          await call("report", {
            employeeId: report.employee.id,
            from: report.from,
            to: report.to,
          }),
        );
    });
  };
  if (!ready) return <div className="login">Carregando ePonto…</div>;
  if (!auth)
    return (
      <div className="login">
        <div className="login-brand">
          <Fingerprint size={48} />
          <h1>
            ePonto<span>Gestão de jornada, com clareza.</span>
          </h1>
          <p>
            Seus dados na sua empresa.
            <br />
            Controle de ponto inteiramente local.
          </p>
        </div>
        <form
          className="login-card"
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            act(async () => {
              if (setup || recover) {
                const result = await call(setup ? "setup" : "recover", data);
                setRecoveryCode(result.recoveryCode);
                setSetup(false);
                setRecover(false);
                setNotice(
                  "Guarde o código de recuperação abaixo em local seguro. Ele permite redefinir o administrador.",
                );
              } else setAuth(await call("login", data));
            }, "");
          }}
        >
          <span className="eyebrow">BEM-VINDO AO EPONTO</span>
          <h2>
            {setup
              ? "Configure seu acesso"
              : recover
                ? "Recuperar administrador"
                : "Acesse sua conta"}
          </h2>
          <p className="muted">
            {setup
              ? "Crie o primeiro administrador para começar."
              : "Informe suas credenciais para continuar."}
          </p>
          <label>
            Usuário
            <input name="name" autoComplete="username" required />
          </label>
          <label>
            Senha
            <input
              name="password"
              type="password"
              minLength={setup ? 10 : 1}
              autoComplete={setup ? "new-password" : "current-password"}
              required
            />
          </label>
          {recover && (
            <label>
              Código de recuperação
              <input name="code" required />
            </label>
          )}
          {recoveryCode && (
            <div className="banner">
              <b>Código de recuperação</b>
              <p style={{ overflowWrap: "anywhere", userSelect: "all" }}>
                {recoveryCode}
              </p>
            </div>
          )}
          {error && <p className="error">{error}</p>}
          {notice && <p>{notice}</p>}
          <button disabled={busy || !window.api}>
            {busy
              ? "Aguarde…"
              : setup
                ? "Criar administrador"
                : recover
                  ? "Redefinir senha"
                  : "Entrar no sistema"}
            <ChevronRight size={17} />
          </button>
          {!setup && (
            <button
              type="button"
              className="link"
              onClick={() => setRecover(!recover)}
            >
              {recover ? "Voltar ao login" : "Recuperar acesso com código"}
            </button>
          )}
          <small>Banco SQLite local • Acesso protegido</small>
        </form>
      </div>
    );
  if (!state)
    return <div className="login">Preparando banco de dados… {error}</div>;
  const canManage = auth.role !== "Funcionário",
    admin = auth.role === "Administrador";
  const employees = state.employees;
  const employee = employees.find((e: any) => e.id === employeeId);
  const filteredRecords = state.records.filter(
    (r: any) =>
      (!employeeId || r.EnNo === employee?.clockId) &&
      r.date >= from &&
      r.date <= to &&
      (!device || r.TMNo === device) &&
      (!situation ||
        (situation === "issues" ? r.flags.length > 0 : r.flags.length === 0)) &&
      (!department ||
        employees.some(
          (e: any) => e.clockId === r.EnNo && e.department === department,
        )) &&
      JSON.stringify(r).toLowerCase().includes(query.toLowerCase()),
  );
  const pending = state.records.filter((r: any) => r.flags.length);
  const unknown = [...new Set(state.records.map((r: any) => r.EnNo))].filter(
    (id) => !employees.some((e: any) => e.clockId === id),
  );
  const visibleMenu = menu.filter(([n]) =>
    admin || canManage
      ? ![
          "Usuários",
          "Configurações",
          "Backup",
          "Importar marcações",
          "Jornadas e escalas",
        ].includes(n) || admin
      : [
          "Dashboard",
          "Marcações",
          "Apuração de ponto",
          "Cartão de ponto",
          "Banco de horas",
        ].includes(n),
  );
  const filters = (
    <div className="filters">
      <select
        value={employeeId}
        onChange={(e) => {
          setEmployeeId(e.target.value);
          setReport(null);
        }}
      >
        <option value="">Todos os funcionários</option>
        {employees.map((e: any) => (
          <option value={e.id} key={e.id}>
            {e.name}
          </option>
        ))}
      </select>
      <input
        type="date"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
      />
      <span>até</span>
      <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      <button
        className="secondary"
        onClick={() =>
          act(
            async () =>
              setReport(await call("report", { employeeId, from, to })),
            "",
          )
        }
        disabled={!employeeId || busy}
      >
        Apurar período
      </button>
    </div>
  );
  const openViewer = (all = false) =>
    act(async () => {
      const params = all
        ? { from, to, department, all: true }
        : {
            employeeId: report?.employee.id || employeeId,
            from: report?.from || from,
            to: report?.to || to,
          };
      const data = await call("reportPreview", params);
      setViewer({ ...data, params, all });
    }, "");
  const review = (row: any, index?: number) => {
    setError("");
    setModal({
      type: "adjust",
      title: "Revisar marcações • " + row.date.split("-").reverse().join("/"),
      data: {
        employeeId: report.employee.id,
        date: row.date,
        times: row.times.join(", "),
        reason: "",
      },
      focusIndex: index,
    });
  };
  const reportTable = report && (
    <ApuracaoTable report={report} canManage={canManage} onReview={review} />
  );
  return (
    <div className={dark ? "app dark" : "app"}>
      <aside>
        <div className="brand">
          <div>
            <Fingerprint size={27} />
          </div>
          <b>
            ePonto<span>GESTÃO DE JORNADA</span>
          </b>
        </div>
        <div className="workspace">
          <span className="company-icon">{(state.company.name || "E")[0]}</span>
          <div>
            <b>{state.company.name || "Minha empresa"}</b>
            <small>Ambiente local</small>
          </div>
          <span className="online" />
        </div>
        <span className="nav-label">PRINCIPAL</span>
        <nav>
          {visibleMenu.map(([name, Icon]) => (
            <button
              key={name}
              className={page === name ? "active" : ""}
              onClick={() => setPage(name)}
            >
              <Icon size={18} />
              {name}
              {name === "Marcações" && pending.length > 0 && (
                <em>{pending.length}</em>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="local-dot" /> Dados salvos neste computador
          <small>ePonto Desktop • v1.0</small>
        </div>
      </aside>
      <div className="main">
        <header>
          <div>
            Visão geral <ChevronRight size={14} /> <b>{page}</b>
          </div>
          <div>
            <button
              className="icon"
              onClick={() => setDark(!dark)}
              aria-label="Alternar tema"
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <span className="avatar">
              {auth.name.slice(0, 2).toUpperCase()}
            </span>
            <span>
              <b>{auth.name}</b>
              <small>{auth.role}</small>
            </span>
            <button
              className="icon"
              onClick={() =>
                act(async () => {
                  await call("logout");
                  setAuth(null);
                }, "")
              }
              title="Sair"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main>
          <div className="page-title">
            <div>
              <span className="eyebrow">CONTROLE DE PONTO</span>
              <h1>{page === "Dashboard" ? "Sua jornada, em dia." : page}</h1>
              <p className="muted">
                {page === "Dashboard"
                  ? "Acompanhe sua equipe e mantenha cada marcação sob controle."
                  : "Organize, confira e acompanhe os registros da sua empresa."}
              </p>
            </div>
            {admin && page === "Dashboard" && (
              <button onClick={() => setPage("Importar marcações")}>
                <Upload size={17} /> Importar marcações
              </button>
            )}
          </div>
          {error && (
            <div className="error toast" onClick={() => setError("")}>
              {error} <span>×</span>
            </div>
          )}
          {notice && (
            <div className="success toast" onClick={() => setNotice("")}>
              {notice} <span>×</span>
            </div>
          )}
          {busy && <div className="banner">Processando…</div>}
          {page === "Dashboard" && (
            <>
              <div className="period">
                <CalendarDays size={17} />
                {new Date().toLocaleDateString("pt-BR", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
                <span className="pill">Offline • SQLite local</span>
              </div>
              <div className="stats">
                {[
                  [
                    Users,
                    "Funcionários",
                    employees.length,
                    `${employees.filter((e: any) => e.active !== false).length} ativos na empresa`,
                  ],
                  [
                    Fingerprint,
                    "Marcações importadas",
                    state.records.length,
                    `${state.imports.length} importações realizadas`,
                  ],
                  [
                    AlertTriangle,
                    "Inconsistências",
                    pending.length,
                    "Registros aguardando revisão",
                  ],
                  [
                    ShieldCheck,
                    "IDs sem cadastro",
                    unknown.length,
                    "Vincule para iniciar a apuração",
                  ],
                ].map(([Icon, label, value, desc]: any, i) => (
                  <div className="stat" key={label}>
                    <div>
                      <span>{label}</span>
                      <span className={"stat-icon c" + i}>
                        <Icon size={20} />
                      </span>
                    </div>
                    <b>{value}</b>
                    <small>{desc}</small>
                  </div>
                ))}
              </div>
              <div className="stats">
                {[
                  ["Horas conferidas", "worked"],
                  ["Horas extras", "extra"],
                  ["Atrasos", "late"],
                  ["Faltas conferidas", "absences"],
                ].map(([label, key]) => (
                  <div className="stat" key={key}>
                    <div>{label}</div>
                    <b>
                      {key === "absences"
                        ? summary.reduce((n, r) => n + r[key], 0)
                        : fmt(summary.reduce((n, r) => n + r[key], 0))}
                    </b>
                    <small>
                      {summary.some((r) => r.pending)
                        ? "Parcial • há dias pendentes de revisão"
                        : "Competência " + from.slice(0, 7)}
                    </small>
                  </div>
                ))}
              </div>
              <div className="dashboard-grid">
                <section className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Movimento de marcações</h3>
                      <p>Registros originais por data</p>
                    </div>
                    <span className="chart-legend">● Marcações</span>
                  </div>
                  <div style={{ height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={Object.entries(
                          state.records.reduce((acc: any, r: any) => {
                            acc[r.date] = (acc[r.date] || 0) + 1;
                            return acc;
                          }, {}),
                        )
                          .sort()
                          .slice(-10)
                          .map(([date, count]) => ({
                            date: date
                              .split("-")
                              .reverse()
                              .slice(0, 2)
                              .join("/"),
                            count,
                          }))}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="count"
                          name="Marcações"
                          fill="#0d9488"
                          radius={[5, 5, 0, 0]}
                          maxBarSize={44}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
                <section className="panel attention">
                  <span className="round-icon">
                    <ShieldCheck size={27} />
                  </span>
                  <h3>
                    Uma conferência faz
                    <br />
                    toda a diferença.
                  </h3>
                  <p>
                    Revise datas suspeitas e batidas próximas antes de concluir
                    a apuração.
                  </p>
                  <div>
                    <b>{pending.length}</b>
                    <span>marcações sinalizadas</span>
                  </div>
                  <button
                    className="secondary"
                    onClick={() => setPage("Marcações")}
                  >
                    Conferir marcações <ArrowUpRight size={16} />
                  </button>
                </section>
              </div>
              <section className="panel">
                <div className="panel-title">
                  <div>
                    <h3>Últimas importações</h3>
                    <p>Histórico dos arquivos processados</p>
                  </div>
                  <button
                    className="link"
                    onClick={() => setPage("Importar marcações")}
                  >
                    Ver histórico <ChevronRight size={15} />
                  </button>
                </div>
                <Table
                  headers={[
                    "Arquivo",
                    "Importado em",
                    "Novas marcações",
                    "Duplicadas",
                    "Situação",
                  ]}
                  rows={state.imports
                    .slice(0, 5)
                    .map((r: any) => [
                      r.name,
                      new Date(r.at).toLocaleString("pt-BR"),
                      r.inserted,
                      r.duplicates,
                      <Badge warn={r.issues > 0}>
                        {r.issues ? "Revisar ocorrências" : "Processado"}
                      </Badge>,
                    ])}
                />
              </section>
            </>
          )}
          {page === "Funcionários" && (
            <section className="panel">
              <div className="toolbar">
                <div className="search">
                  <Search size={17} />
                  <input
                    placeholder="Buscar funcionário, matrícula ou setor…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                {canManage && (
                  <button
                    onClick={() =>
                      setModal({
                        type: "employee",
                        title: "Novo funcionário",
                        data: { active: true },
                      })
                    }
                  >
                    <Plus size={17} /> Novo funcionário
                  </button>
                )}
              </div>
              <Table
                headers={[
                  "Funcionário",
                  "Matrícula",
                  "ID do relógio",
                  "Departamento",
                  "CPF",
                  "Status",
                  "",
                ]}
                rows={employees
                  .filter((e: any) =>
                    JSON.stringify(e)
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  )
                  .map((e: any) => [
                    <strong>{e.name}</strong>,
                    e.registration || "—",
                    e.clockId,
                    e.department || "—",
                    e.cpf
                      ? "***.***.***-" + e.cpf.replace(/\D/g, "").slice(-2)
                      : "—",
                    <Badge warn={e.active === false}>
                      {e.active === false ? "Inativo" : "Ativo"}
                    </Badge>,
                    canManage ? (
                      <button
                        className="link"
                        onClick={() =>
                          setModal({
                            type: "employee",
                            title: "Editar funcionário",
                            data: e,
                          })
                        }
                      >
                        Editar
                      </button>
                    ) : null,
                  ])}
              />
              {unknown.length > 0 && (
                <div className="banner">
                  IDs importados sem cadastro: {unknown.join(", ")}. Cadastre um
                  funcionário com o ID correspondente.
                </div>
              )}
            </section>
          )}
          {page === "Jornadas e escalas" && (
            <>
              <section className="panel">
                <div className="panel-title">
                  <h3>Jornadas cadastradas</h3>
                  <button
                    onClick={() =>
                      setModal({
                        type: "schedule",
                        title: "Nova versão de jornada",
                        data: {
                          start: "08:00",
                          breakStart: "12:00",
                          breakEnd: "14:00",
                          end: "18:00",
                          days: "1,2,3,4,5",
                          tolerance: 0,
                        },
                      })
                    }
                  >
                    <Plus size={17} /> Nova jornada
                  </button>
                </div>
                <Table
                  headers={["Nome", "Tipo", "Carga semanal", "Status", ""]}
                  rows={state.schedules.map((s: any) => [
                    s.name,
                    s.kind || "Semanal",
                    s.week
                      ? weeklyHours(s.week)
                      : (s.days || []).length + " dias / semana",
                    s.active === false ? "Inativo" : "Ativo",
                    <button
                      className="link"
                      onClick={() => {
                        setError("");
                        setModal({
                          type: "schedule",
                          title: "Editar horário",
                          data: s,
                        });
                      }}
                    >
                      Editar horário
                    </button>,
                  ])}
                />
              </section>
              <section className="panel">
                <div className="panel-title">
                  <div>
                    <h3>Histórico de vínculos</h3>
                    <p>Uma nova vigência preserva os períodos anteriores.</p>
                  </div>
                  <button
                    className="secondary"
                    onClick={() =>
                      setModal({
                        type: "assignment",
                        title: "Vincular jornada",
                        data: {},
                      })
                    }
                  >
                    Novo vínculo
                  </button>
                </div>
                <Table
                  headers={["Funcionário", "Jornada", "Vigência"]}
                  rows={state.assignments.map((a: any) => [
                    employees.find((e: any) => e.id === a.employeeId)?.name,
                    state.schedules.find((s: any) => s.id === a.scheduleId)
                      ?.name,
                    a.effective,
                  ])}
                />
              </section>
            </>
          )}
          {page === "Importar marcações" && (
            <>
              <section className="upload-zone">
                <div className="round-icon">
                  <Upload size={30} />
                </div>
                <h2>Importe as marcações do seu relógio</h2>
                <p>
                  Selecione um ou mais arquivos TXT Duravell para conferir antes
                  de importar.
                </p>
                <button
                  disabled={busy}
                  onClick={() =>
                    act(async () => setPreview(await call("preview")), "")
                  }
                >
                  <Plus size={17} /> Selecionar arquivos TXT
                </button>
                <small>
                  Os registros originais são preservados. Reimportações não
                  duplicam batidas idênticas.
                </small>
              </section>
              {preview && (
                <section className="panel">
                  <div className="panel-title">
                    <h3>
                      Pré-visualização •{" "}
                      {preview.reduce(
                        (s: number, f: any) => s + f.records.length,
                        0,
                      )}{" "}
                      registros
                    </h3>
                    <button
                      onClick={() =>
                        act(async () => {
                          const result = await call("import");
                          setPreview(null);
                          setNotice(
                            result
                              .map(
                                (r: any) =>
                                  `${r.name}: ${r.inserted} novas, ${r.duplicates} duplicadas, ${r.issues} sinalizadas`,
                              )
                              .join(" • "),
                          );
                        }, "")
                      }
                    >
                      Confirmar importação
                    </button>
                  </div>
                  {preview.map((f: any) => (
                    <div key={f.name}>
                      <h4>{f.name}</h4>
                      <Table
                        headers={[
                          "No",
                          "Equipamento",
                          "EnNo",
                          "Nome",
                          "Data e hora",
                          "Ocorrências",
                        ]}
                        rows={f.records.map((r: any) => [
                          r.No,
                          r.TMNo,
                          r.EnNo,
                          r.Name || "—",
                          r.DateTime,
                          r.duplicate
                            ? "Já importado"
                            : r.flags.join(", ") || "Válido",
                        ])}
                      />
                    </div>
                  ))}
                </section>
              )}
              <section className="panel">
                <h3>Histórico de importações</h3>
                <Table
                  headers={[
                    "Arquivo",
                    "Data",
                    "Total",
                    "Novas",
                    "Duplicadas",
                    "Sinalizadas",
                  ]}
                  rows={state.imports.map((r: any) => [
                    r.name,
                    new Date(r.at).toLocaleString("pt-BR"),
                    r.total,
                    r.inserted,
                    r.duplicates,
                    r.issues,
                  ])}
                />
              </section>
            </>
          )}
          {page === "Marcações" && (
            <section className="panel">
              {filters}
              <div className="filters">
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  <option value="">Todos os departamentos</option>
                  {[
                    ...new Set(
                      employees.map((e: any) => e.department).filter(Boolean),
                    ),
                  ].map((d: any) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                <select
                  value={device}
                  onChange={(e) => setDevice(e.target.value)}
                >
                  <option value="">Todos os equipamentos</option>
                  {[...new Set(state.records.map((r: any) => r.TMNo))].map(
                    (d: any) => (
                      <option key={d}>{d}</option>
                    ),
                  )}
                </select>
                <select
                  value={situation}
                  onChange={(e) => setSituation(e.target.value)}
                >
                  <option value="">Todas as situações</option>
                  <option value="issues">Com inconsistências</option>
                  <option value="ok">Sem alerta de origem</option>
                </select>
              </div>
              <div className="search">
                <Search size={17} />
                <input
                  placeholder="Buscar ID, equipamento ou ocorrência…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPagination(0);
                  }}
                />
              </div>
              <Table
                headers={[
                  "No",
                  "Funcionário / EnNo",
                  "Equipamento",
                  "Data e hora original",
                  "Mode",
                  "Ocorrências",
                  "Registro original",
                ]}
                rows={filteredRecords
                  .slice(pagination * 25, (pagination + 1) * 25)
                  .map((r: any) => [
                    r.No,
                    employees.find((e: any) => e.clockId === r.EnNo)?.name ||
                      `ID ${r.EnNo} • sem cadastro`,
                    r.TMNo,
                    r.DateTime,
                    r.Mode,
                    <Badge warn={r.flags.length > 0}>
                      {r.flags.join(", ") || "Original preservado"}
                    </Badge>,
                    <details>
                      <summary>Ver campos</summary>
                      <p>
                        Nome: {r.Name || "(vazio)"} • GMNo: {r.GMNo}
                        <br />
                        Linha: {r.line}
                      </p>
                      <pre>{r.raw}</pre>
                    </details>,
                  ])}
              />
              <div className="pager">
                <span>
                  {filteredRecords.length} registros • página {pagination + 1}
                </span>
                <button
                  className="secondary"
                  disabled={!pagination}
                  onClick={() => setPagination(pagination - 1)}
                >
                  Anterior
                </button>
                <button
                  className="secondary"
                  disabled={(pagination + 1) * 25 >= filteredRecords.length}
                  onClick={() => setPagination(pagination + 1)}
                >
                  Próxima
                </button>
              </div>
              <h3>Ajustes administrativos</h3>
              <Table
                headers={[
                  "Dia",
                  "Horários revisados",
                  "Justificativa",
                  "Responsável",
                ]}
                rows={state.adjustments
                  .filter(
                    (a: any) => !employeeId || a.employeeId === employeeId,
                  )
                  .map((a: any) => [
                    a.date,
                    <span className="adjusted">{a.times.join(" / ")}</span>,
                    a.reason,
                    a.actor,
                  ])}
              />
            </section>
          )}
          {[
            "Apuração de ponto",
            "Cartão de ponto",
            "Relatórios",
            "Banco de horas",
          ].includes(page) && (
            <section className="panel">
              {filters}
              {page === "Relatórios" && canManage && (
                <div className="toolbar">
                  <p>
                    Cartões individuais por funcionário, reunidos em um PDF.
                  </p>
                  <button
                    className="secondary"
                    onClick={() =>
                      act(
                        () => openViewer(true),
                        "PDF de funcionários exportado.",
                      )
                    }
                  >
                    Visualizar cartões de todos
                  </button>
                </div>
              )}
              {page === "Banco de horas" && (
                <div className="banner">
                  {state.company.bankEnabled
                    ? `Banco habilitado. Regra: ${state.company.compensateDelays ? "saldo bruto com compensação expressamente habilitada" : "crédito de extras sem compensação de atrasos"}.`
                    : "Banco de horas desabilitado. Configure a regra na tela da empresa para calcular créditos."}
                </div>
              )}
              {report ? (
                <>
                  <div className="panel-title">
                    <div>
                      <h3>{report.employee.name}</h3>
                      <p>
                        {report.employee.department} •{" "}
                        {report.employee.registration}
                      </p>
                    </div>
                    <div className="actions">
                      <button
                        className="secondary"
                        onClick={() => openViewer()}
                      >
                        Visualizar / imprimir
                      </button>
                      <button
                        className="secondary"
                        onClick={() =>
                          act(
                            () =>
                              call("excel", {
                                employeeId: report.employee.id,
                                from: report.from,
                                to: report.to,
                              }),
                            "Arquivo Excel exportado.",
                          )
                        }
                      >
                        <Download size={16} /> Excel
                      </button>
                      <button
                        onClick={() =>
                          act(
                            () =>
                              call("pdf", {
                                employeeId: report.employee.id,
                                from: report.from,
                                to: report.to,
                              }),
                            "PDF exportado.",
                          )
                        }
                      >
                        <FileText size={16} /> Exportar PDF A4
                      </button>
                    </div>
                  </div>
                  {reportTable}
                  {page === "Banco de horas" && state.company.bankEnabled && (
                    <div className="totals">
                      <div>
                        <span>Crédito do período</span>
                        <b>
                          {report.rows.some((r: any) => r.pending)
                            ? "Pendente"
                            : fmt(
                                report.rows.reduce(
                                  (n: number, r: any) => n + (r.bank || 0),
                                  0,
                                ),
                              )}
                        </b>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <Empty text="Selecione um funcionário e clique em Apurar período para conferir seu cartão." />
              )}
              {page === "Apuração de ponto" && admin && (
                <div className="closure">
                  <h3>Fechamento mensal</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const p = Object.fromEntries(
                        new FormData(e.currentTarget),
                      );
                      act(
                        () =>
                          call("closure", {
                            ...p,
                            closed: p.closed === "true",
                          }),
                        "Fechamento atualizado.",
                      );
                    }}
                  >
                    <input
                      type="month"
                      name="month"
                      defaultValue={from.slice(0, 7)}
                      required
                    />
                    <select name="closed">
                      <option value="true">Fechar competência</option>
                      <option value="false">Reabrir competência</option>
                    </select>
                    <input
                      name="reason"
                      placeholder="Justificativa obrigatória"
                      required
                    />
                    <button>Confirmar</button>
                  </form>
                  <Table
                    headers={[
                      "Competência",
                      "Situação",
                      "Responsável",
                      "Justificativa",
                    ]}
                    rows={state.closures.map((c: any) => [
                      c.month,
                      c.closed ? "Fechado" : "Aberto",
                      c.actor,
                      c.reason,
                    ])}
                  />
                </div>
              )}
            </section>
          )}
          {page === "Usuários" && (
            <section className="panel">
              <div className="panel-title">
                <h3>Acessos ao sistema</h3>
                <button
                  onClick={() =>
                    setModal({ type: "user", title: "Novo usuário", data: {} })
                  }
                >
                  <Plus size={17} /> Novo usuário
                </button>
              </div>
              <Table
                headers={[
                  "Usuário",
                  "Perfil",
                  "Funcionário vinculado",
                  "Departamentos",
                ]}
                rows={state.users.map((u: any) => [
                  u.name,
                  u.role,
                  employees.find((e: any) => e.id === u.employeeId)?.name ||
                    "—",
                  u.departments,
                ])}
              />
            </section>
          )}
          {page === "Configurações" && (
            <>
              <section className="panel">
                <div className="panel-title">
                  <div>
                    <h3>Dados da empresa</h3>
                    <p>Utilizados no cabeçalho dos relatórios.</p>
                  </div>
                  <button
                    onClick={() =>
                      setModal({
                        type: "company",
                        title: "Configurar empresa",
                        data: state.company,
                      })
                    }
                  >
                    Editar empresa
                  </button>
                </div>
                <h2>{state.company.name || "Empresa não configurada"}</h2>
                <p>
                  {state.company.cnpj || "CNPJ não informado"} •{" "}
                  {state.company.address}
                </p>
                {state.company.logo && (
                  <img
                    src={state.company.logo}
                    alt="Logotipo da empresa"
                    style={{ maxHeight: 50, maxWidth: 180, marginRight: 25 }}
                  />
                )}
                <button
                  className="secondary"
                  onClick={() =>
                    act(() => call("logo"), "Logotipo atualizado.")
                  }
                >
                  Selecionar logotipo
                </button>
              </section>
              <section className="panel">
                <div className="panel-title">
                  <h3>Feriados</h3>
                  <button
                    className="secondary"
                    onClick={() =>
                      setModal({
                        type: "holiday",
                        title: "Cadastrar feriado",
                        data: {},
                      })
                    }
                  >
                    Adicionar feriado
                  </button>
                </div>
                <Table
                  headers={["Data", "Descrição"]}
                  rows={state.holidays.map((h: any) => [h.date, h.name])}
                />
              </section>
              <section className="panel">
                <div className="panel-title">
                  <h3>Equipamentos</h3>
                  <button
                    className="secondary"
                    onClick={() =>
                      setModal({
                        type: "device",
                        title: "Cadastrar equipamento",
                        data: {},
                      })
                    }
                  >
                    Adicionar equipamento
                  </button>
                </div>
                <Table
                  headers={["Identificador", "Nome"]}
                  rows={state.devices.map((d: any) => [d.code, d.name])}
                />
              </section>
              <section className="panel">
                <h3>Trilha de auditoria</h3>
                <Table
                  headers={["Data", "Usuário", "Ação", "Detalhes"]}
                  rows={state.audit.slice(0, 50).map((a: any) => [
                    new Date(a.at).toLocaleString("pt-BR"),
                    a.actor,
                    a.action,
                    <details>
                      <summary>Ver dados</summary>
                      <pre>{a.data}</pre>
                    </details>,
                  ])}
                />
              </section>
            </>
          )}
          {page === "Backup" && (
            <section className="panel backup">
              <Database size={46} />
              <h2>Proteja o histórico da sua empresa</h2>
              <p>
                O backup inclui cadastros, marcações originais, revisões,
                usuários e auditorias.
              </p>
              <div className="actions">
                <button
                  onClick={() => act(() => call("backup"), "Backup concluído.")}
                >
                  <Download size={18} /> Criar backup SQLite
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    act(async () => {
                      if (await call("restore")) {
                        setAuth(null);
                        setNotice("Backup restaurado. Entre novamente.");
                      }
                    }, "")
                  }
                >
                  <Database size={18} /> Restaurar backup
                </button>
              </div>
              <p className="muted">
                A restauração verifica a integridade e mantém uma cópia do banco
                anterior.
              </p>
            </section>
          )}
          <footer className="main-footer">
            <span>
              <span className="local-dot" /> Armazenamento local conectado
            </span>
            <span>ePonto • Gestão de pessoas e tempo</span>
          </footer>
        </main>
      </div>
      {modal?.type === "schedule" && (
        <ScheduleEditor
          key={modal.data?.id || "new"}
          initial={modal.data}
          error={error}
          busy={busy}
          linked={state.assignments.some(
            (a: any) => a.scheduleId === modal.data?.id,
          )}
          onClose={() => setModal(null)}
          onSave={(data: any) =>
            act(async () => {
              await call("save", { type: "schedule", data });
              setModal(null);
            }, "Horário salvo.")
          }
        />
      )}
      {modal && modal.type !== "schedule" && (
        <div className="overlay">
          <form className="modal" onSubmit={saveForm}>
            <div className="panel-title">
              <h2>{modal.title}</h2>
              <button
                type="button"
                className="icon"
                onClick={() => setModal(null)}
              >
                ×
              </button>
            </div>
            {error && <div className="error">{error}</div>}
            <div className="form-grid">
              {modal.type === "employee" && (
                <>
                  {field("Nome completo", "name", "text", true)}
                  {field("ID do relógio (EnNo)", "clockId", "text", true)}
                  {field("Matrícula", "registration")}
                  {field("CPF", "cpf")}
                  {field("PIS", "pis")}
                  {field("CTPS", "ctps")}
                  {field("Departamento", "department")}
                  {field("Cargo", "job")}
                  {field("Admissão", "admission", "date")}
                  {field("Desligamento", "termination", "date")}
                  {field("E-mail", "email", "email")}
                  {field("Telefone", "phone")}
                  {!modal.data?.id &&
                    field(
                      "Jornada inicial",
                      "scheduleId",
                      "text",
                      false,
                      state.schedules.map((s: any) => ({
                        value: s.id,
                        label: s.name,
                      })),
                    )}
                  {field("Status", "active", "text", true, [
                    { value: "true", label: "Ativo" },
                    { value: "false", label: "Inativo" },
                  ])}
                </>
              )}
              {modal.type === "schedule" && (
                <>
                  {field("Nome da jornada", "name", "text", true)}
                  {field("Entrada", "start", "time", true)}
                  {field("Início intervalo", "breakStart", "time")}
                  {field("Fim intervalo", "breakEnd", "time")}
                  {field("Saída", "end", "time", true)}
                  {field("Dias (0=dom, 1=seg…6=sáb)", "days", "text", true)}
                  {field("Tolerância em minutos", "tolerance", "number", true)}
                </>
              )}
              {modal.type === "assignment" && (
                <>
                  {field(
                    "Funcionário",
                    "employeeId",
                    "text",
                    true,
                    employees.map((e: any) => ({ value: e.id, label: e.name })),
                  )}
                  {field(
                    "Jornada",
                    "scheduleId",
                    "text",
                    true,
                    state.schedules.map((s: any) => ({
                      value: s.id,
                      label: s.name,
                    })),
                  )}
                  {field("Vigência a partir de", "effective", "date", true)}
                </>
              )}
              {modal.type === "company" && (
                <>
                  {field("Razão social / Nome", "name", "text", true)}
                  {field("Nome fantasia", "tradeName")}
                  {field("CNPJ", "cnpj")}
                  {field("Inscrição estadual", "stateRegistration")}
                  {field("Endereço", "address")}
                  {field("Telefone", "phone")}
                  {field(
                    "Adicional de hora extra (%)",
                    "extraPercent",
                    "number",
                  )}
                  {field("Banco de horas", "bankEnabled", "text", false, [
                    { value: "true", label: "Habilitado" },
                    { value: "false", label: "Desabilitado" },
                  ])}
                  {field(
                    "Compensar atrasos no banco",
                    "compensateDelays",
                    "text",
                    false,
                    [
                      { value: "true", label: "Sim, usar saldo bruto" },
                      { value: "false", label: "Não, somente extras" },
                    ],
                  )}
                  {field(
                    "Backup automático diário",
                    "autoBackup",
                    "text",
                    false,
                    [
                      { value: "true", label: "Ativado" },
                      { value: "false", label: "Desativado" },
                    ],
                  )}
                </>
              )}
              {modal.type === "holiday" && (
                <>
                  {field("Data", "date", "date", true)}
                  {field("Descrição", "name", "text", true)}
                </>
              )}
              {modal.type === "device" && (
                <>
                  {field("Código TMNo", "code", "text", true)}
                  {field("Nome", "name", "text", true)}
                </>
              )}
              {modal.type === "user" && (
                <>
                  {field("Usuário", "name", "text", true)}
                  {field(
                    "Senha (mínimo 10 caracteres)",
                    "password",
                    "password",
                    true,
                  )}
                  {field(
                    "Perfil",
                    "role",
                    "text",
                    true,
                    ["Administrador", "RH/Gestor", "Funcionário"].map((s) => ({
                      value: s,
                      label: s,
                    })),
                  )}
                  {field(
                    "Funcionário vinculado",
                    "employeeId",
                    "text",
                    false,
                    employees.map((e: any) => ({ value: e.id, label: e.name })),
                  )}
                  {field(
                    "Departamentos autorizados (separados por vírgula)",
                    "departments",
                  )}
                </>
              )}
              {modal.type === "adjust" && (
                <>
                  <input
                    type="hidden"
                    name="employeeId"
                    value={modal.data.employeeId}
                  />
                  {field("Data", "date", "date", true)}
                  <div className="marking-inputs">
                    {Array.from(
                      {
                        length: Math.max(
                          6,
                          Math.ceil(
                            modal.data.times
                              .split(",")
                              .filter((t: string) => t.trim()).length / 2,
                          ) * 2,
                        ),
                      },
                      (_, i) => (
                        <label key={i}>
                          {i % 2 ? "Saída" : "Entrada"} {Math.floor(i / 2) + 1}
                          <input
                            name={"time" + i}
                            type="time"
                            defaultValue={
                              modal.data.times.split(",")[i]?.trim() || ""
                            }
                            autoFocus={
                              modal.focusIndex === i ||
                              (modal.focusIndex == null && i === 0)
                            }
                          />
                        </label>
                      ),
                    )}
                  </div>
                  {field(
                    "Justificativa da revisão / correção",
                    "reason",
                    "text",
                    true,
                  )}
                  <p className="form-help">
                    Confirme a sequência de entradas e saídas em pares. Para
                    jornada noturna, inclua os horários do dia seguinte após os
                    do dia inicial. O original permanece inalterado.
                  </p>
                </>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => setModal(null)}
              >
                Cancelar
              </button>
              <button disabled={busy}>
                Salvar {modal.type === "adjust" ? "revisão" : ""}
              </button>
            </div>
          </form>
        </div>
      )}
      {viewer && (
        <ReportViewer
          html={viewer.html}
          busy={busy}
          all={viewer.all}
          onClose={() => setViewer(null)}
          onPrint={() => act(() => call("print", viewer.params), "")}
          onPdf={() =>
            act(
              () => call(viewer.all ? "pdfAll" : "pdf", viewer.params),
              "PDF salvo.",
            )
          }
        />
      )}
    </div>
  );
}
function weeklyHours(week: any[]) {
  let minutes = 0;
  for (const r of week) {
    const t = r.times || [];
    let offset = 0,
      prev = 0;
    const m = t.map((v: string) => {
      let n = Number(v.slice(0, 2)) * 60 + Number(v.slice(3)) + offset;
      if (n < prev) {
        offset += 1440;
        n += 1440;
      }
      prev = n;
      return n;
    });
    for (let i = 1; i < m.length; i += 2) minutes += m[i] - m[i - 1];
  }
  return fmt(minutes);
}
function Badge({ children, warn = false }: any) {
  return (
    <span className={warn ? "badge warning" : "badge"}>
      {warn ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}{" "}
      {children}
    </span>
  );
}
function Empty({
  text = "Nenhum registro por aqui. Os dados aparecerão após o cadastro ou a importação.",
}) {
  return (
    <div className="empty">
      <FileText size={30} />
      <p>{text}</p>
    </div>
  );
}
function Table({ headers, rows }: any) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((h: string, i: number) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row: any[], i: number) => (
            <tr key={i}>
              {row.map((v: any, j: number) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty />}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
